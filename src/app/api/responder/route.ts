import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { disciplina, textoBase } = await request.json();
    const temaOuTexto = textoBase?.trim();

    const instrucaoConteudo = temaOuTexto
      ? `Com base no seguinte tópico, artigo ou texto legal informado pelo aluno: "${temaOuTexto}".`
      : `Selecione os artigos, súmulas e tópicos mais cobrados pela banca Cebraspe nas últimas provas da PRF dentro da disciplina "${disciplina}".`;

    const prompt = `
      Atue como examinador sênior da banca Cebraspe elaborando questões inéditas para o concurso da Polícia Rodoviária Federal (PRF).
      Disciplina: "${disciplina}".
      ${instrucaoConteudo}

      Crie 5 assertivas inéditas para julgamento (Certo ou Errado).
      
      Regras estritas:
      - Use a legislação brasileira vigente e atualizada (incluindo alterações recentes no CTB e Código Penal).
      - Para itens ERRADOS ("E"), use pegadinhas clássicas do Cebraspe: trocar "deve" por "pode", inverter prazos, trocar suspensão por cassação ou generalizar exceções.
      - Equilibre entre itens Certos ("C") e Errados ("E").
      - Na justificativa, cite exatamente o número do artigo, inciso, parágrafo ou súmula correspondente.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: questoesSchema,
        temperature: 0.4,
      },
    });

    const geradas = JSON.parse(response.text || '[]');

    const salvas = await Promise.all(
      geradas.map((q: { enunciado: string; gabarito: string; justificativa: string }) =>
        prisma.questao.create({
          data: {
            disciplina: disciplina || 'Legislação de Trânsito (CTB)',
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

