import { NextResponse } from 'next/server';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { prisma } from '@/lib/prisma';

const ai = new GoogleGenAI();

const questoesSchema: Schema = {
  type: Type.ARRAY,
  description: 'Lista de questões inéditas estilo Cebraspe (Certo ou Errado).',
  items: {
    type: Type.OBJECT,
    properties: {
      enunciado: {
        type: Type.STRING,
        description: 'Assertiva afirmativa e direta para ser julgada como Certo ou Errado.',
      },
      gabarito: {
        type: Type.STRING,
        description: 'Apenas "C" para Certo ou "E" para Errado.',
      },
      justificativa: {
        type: Type.STRING,
        description: 'Explicação fundamentada citando o artigo exato da lei, regra ou entendimento.',
      },
    },
    required: ['enunciado', 'gabarito', 'justificativa'],
  },
};

export async function GET() {
  const questoes = await prisma.questao.findMany({
    orderBy: { id: 'desc' },
  });
  return NextResponse.json(questoes);
}

export async function POST(request: Request) {
  try {
    const { disciplina, textoBase } = await request.json();
    const temaOuTexto = textoBase?.trim();

    const instrucaoConteudo = temaOuTexto
      ? 'Foque especificamente neste subtópico, ideia ou texto base informado pelo aluno: "' + temaOuTexto + '".'
      : 'Selecione livremente os tópicos, regras, artigos ou conceitos mais cobrados pela banca Cebraspe nas últimas provas da PRF dentro desta disciplina.';

    const prompt =
      'Atue como examinador sênior da banca Cebraspe elaborando questões inéditas para o concurso da Polícia Rodoviária Federal (PRF).\n' +
      'Disciplina selecionada: "' + (disciplina || 'Língua Portuguesa') + '".\n' +
      instrucaoConteudo + '\n\n' +
      'Crie 5 assertivas inéditas para julgamento (Certo ou Errado).\n' +
      'Regras estritas:\n' +
      '- Para itens ERRADOS ("E"), use pegadinhas clássicas do Cebraspe: inverter conceitos, trocar "deve" por "pode", alterar prazos, trocar exceções por regra geral ou criar conclusões falsas.\n' +
      '- Equilibre entre itens Certos ("C") e Errados ("E").\n' +
      '- Na justificativa, explique claramente o porquê do gabarito (citando o artigo de lei, regra gramatical ou fórmula correspondente).';

        const modelos = [
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
    ];

    let response = null;
    let ultimoErro: unknown = null;

    for (const modelo of modelos) {
      try {
        response = await ai.models.generateContent({
          model: modelo,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: questoesSchema,
            temperature: 0.5,
          },
        });
        if (response?.text) break;
      } catch (err) {
        ultimoErro = err;
        console.warn(`Modelo ${modelo} indisponível, tentando próximo...`);
      }
    }

    if (!response?.text) {
      throw ultimoErro || new Error('Todos os modelos estão temporariamente ocupados.');
    }


    const geradas = JSON.parse(response.text || '[]');

    const salvas = await Promise.all(
      geradas.map((q: { enunciado: string; gabarito: string; justificativa: string }) =>
        prisma.questao.create({
          data: {
            disciplina: disciplina || 'Língua Portuguesa',
            enunciado: q.enunciado,
            gabarito: q.gabarito.toUpperCase().startsWith('C') ? 'C' : 'E',
            justificativa: q.justificativa,
          },
        })
      )
    );

    return NextResponse.json(salvas);
  } catch (error: any) {
    console.error('ERRO DETALHADO:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao gerar questões com Gemini.' },
      { status: 500 }
    );
  }
}
