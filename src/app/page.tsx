'use client';

import { useEffect, useState } from 'react';

type Questao = {
  id: number;
  disciplina: string;
  enunciado: string;
  gabarito: string;
  justificativa: string;
  respostaUser: string | null;
  acertou: boolean | null;
};

export default function Home() {
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [disciplina, setDisciplina] = useState('Língua Portuguesa');
  const [textoBase, setTextoBase] = useState('');
  const [loading, setLoading] = useState(false);
  const [filtro, setFiltro] = useState<'PENDENTES' | 'ERRADAS' | 'TODAS'>('PENDENTES');

  const carregarQuestoes = async () => {
    const res = await fetch('/api/questoes');
    if (res.ok) {
      const data = await res.json();
      setQuestoes(data);
    }
  };

  useEffect(() => {
    carregarQuestoes();
  }, []);

  const gerarComGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/questoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disciplina, textoBase }),
      });

      if (res.ok) {
        setTextoBase('');
        setFiltro('PENDENTES');
        await carregarQuestoes();
      } else {
        const err = await res.json().catch(() => ({}));
        alert('Erro ao gerar: ' + (err.error || res.status));
      }
    } finally {
      setLoading(false);
    }
  };

  const responder = async (id: number, respostaUser: 'C' | 'E' | 'B') => {
    const res = await fetch('/api/responder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, respostaUser }),
    });

    if (res.ok) {
      const atualizada = await res.json();
      setQuestoes((prev) => prev.map((q) => (q.id === id ? atualizada : q)));
    } else {
      const err = await res.json().catch(() => ({}));
      alert('Erro ao salvar resposta: ' + (err.error || res.status));
    }
  };
    const zerarPainel = async (modo: 'ZERAR_RESPOSTAS' | 'APAGAR_TUDO') => {
    const mensagem =
      modo === 'APAGAR_TUDO'
        ? 'Tem certeza? Isso vai apagar TODAS as questões e o histórico do banco.'
        : 'Zerar o placar e refazer todas as questões desde o início?';

    if (!window.confirm(mensagem)) return;

    const res = await fetch('/api/zerar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modo }),
    });

    if (res.ok) {
      setFiltro('PENDENTES');
      await carregarQuestoes();
    } else {
      alert('Erro ao zerar o painel.');
    }
  };

  const certas = questoes.filter((q) => q.acertou === true).length;
  const erradas = questoes.filter((q) => q.acertou === false).length;
  const brancos = questoes.filter((q) => q.respostaUser === 'B').length;
  const notaLiquida = certas - erradas;

    // Agrupamento de desempenho por matéria
  const mapaDisciplinas: Record<
    string,
    { certas: number; erradas: number; brancos: number; totalRespondidas: number }
  > = {};

  questoes.forEach((q) => {
    if (q.respostaUser === null) return;
    if (!mapaDisciplinas[q.disciplina]) {
      mapaDisciplinas[q.disciplina] = {
        certas: 0,
        erradas: 0,
        brancos: 0,
        totalRespondidas: 0,
      };
    }
    mapaDisciplinas[q.disciplina].totalRespondidas += 1;
    if (q.acertou === true) mapaDisciplinas[q.disciplina].certas += 1;
    else if (q.acertou === false) mapaDisciplinas[q.disciplina].erradas += 1;
    else if (q.respostaUser === 'B') mapaDisciplinas[q.disciplina].brancos += 1;
  });

  const desempenhoPorMateria = Object.entries(mapaDisciplinas)
    .map(([nome, dados]) => {
      const julgadas = dados.certas + dados.erradas;
      const taxaAcerto = julgadas > 0 ? Math.round((dados.certas / julgadas) * 100) : 0;
      const liquidaMateria = dados.certas - dados.erradas;
      return { nome, ...dados, taxaAcerto, liquidaMateria };
    })
    .sort((a, b) => a.taxaAcerto - b.taxaAcerto); // Piores taxas no topo para priorizar estudo


  const questoesFiltradas = questoes.filter((q) => {
    if (filtro === 'PENDENTES') return q.respostaUser === null;
    if (filtro === 'ERRADAS') return q.acertou === false;
    return true;
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-2xl font-bold text-amber-400">PRF Tático — Painel Cebraspe</h1>
            <p className="text-sm text-slate-400">Simulados com IA + Cálculo de Nota Líquida</p>
          </div>

          <div className="grid grid-cols-4 gap-3 text-center">
            <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
              <span className="block text-xs text-slate-400">Certas</span>
              <span className="text-lg font-bold text-emerald-400">{certas}</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
              <span className="block text-xs text-slate-400">Erradas</span>
              <span className="text-lg font-bold text-rose-400">{erradas}</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
              <span className="block text-xs text-slate-400">Branco</span>
              <span className="text-lg font-bold text-slate-300">{brancos}</span>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/40 px-3 py-2 rounded-lg">
              <span className="block text-xs text-amber-300">Líquida</span>
              <span className="text-lg font-bold text-amber-400">{notaLiquida}</span>
            </div>
          </div>
        </header>
                  <div className="space-y-2">
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
                <span className="block text-xs text-slate-400">Certas</span>
                <span className="text-lg font-bold text-emerald-400">{certas}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
                <span className="block text-xs text-slate-400">Erradas</span>
                <span className="text-lg font-bold text-rose-400">{erradas}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
                <span className="block text-xs text-slate-400">Branco</span>
                <span className="text-lg font-bold text-slate-300">{brancos}</span>
              </div>
              <div className="bg-amber-500/10 border border-amber-500/40 px-3 py-2 rounded-lg">
                <span className="block text-xs text-amber-300">Líquida</span>
                <span className="text-lg font-bold text-amber-400">{notaLiquida}</span>
              </div>
            </div>

            {questoes.length > 0 && (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => zerarPainel('ZERAR_RESPOSTAS')}
                  className="text-xs px-2.5 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400 hover:text-amber-300 transition"
                >
                  Zerar Placar (Refazer)
                </button>
                <button
                  type="button"
                  onClick={() => zerarPainel('APAGAR_TUDO')}
                  className="text-xs px-2.5 py-1 rounded border border-rose-900/60 bg-rose-950/30 text-rose-300 hover:border-rose-500 transition"
                >
                  Apagar Tudo
                </button>
              </div>
            )}
          </div>


                {/* Gráfico de Desempenho por Matéria */}
        {desempenhoPorMateria.length > 0 && (
          <section className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Desempenho por Matéria</h2>
              <span className="text-xs text-slate-400">Meta PRF: &ge; 75%</span>
            </div>

            <div className="space-y-4">
              {desempenhoPorMateria.map((m) => {
                const corBarra =
                  m.taxaAcerto >= 75
                    ? 'bg-emerald-500'
                    : m.taxaAcerto >= 50
                    ? 'bg-amber-400'
                    : 'bg-rose-500';

                const corTexto =
                  m.taxaAcerto >= 75
                    ? 'text-emerald-400'
                    : m.taxaAcerto >= 50
                    ? 'text-amber-400'
                    : 'text-rose-400';

                return (
                  <div key={m.nome} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs md:text-sm">
                      <span className="font-medium text-slate-200">{m.nome}</span>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-400">
                          {m.certas}C / {m.erradas}E / {m.brancos}B
                        </span>
                        <span className="font-semibold text-slate-300">
                          Líq: {m.liquidaMateria > 0 ? '+' + m.liquidaMateria : m.liquidaMateria}
                        </span>
                        <span className={'font-bold ' + corTexto}>{m.taxaAcerto}%</span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={'h-full transition-all duration-500 ' + corBarra}
                        style={{ width: m.taxaAcerto + '%' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
          <h2 className="text-lg font-semibold">Gerar Bateria de Questões (Gemini)</h2>
          <form onSubmit={gerarComGemini} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Disciplina / Tópico Principal
              </label>
              <select
                value={disciplina}
                onChange={(e) => setDisciplina(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
              >
                <optgroup label="Bloco I — Conhecimentos Gerais">
                  <option>Língua Portuguesa</option>
                  <option>Raciocínio Lógico-Matemático</option>
                  <option>Informática</option>
                  <option>Física</option>
                  <option>Ética no Serviço Público</option>
                  <option>Geopolítica</option>
                  <option>Língua Estrangeira (Inglês ou Espanhol)</option>
                </optgroup>
                <optgroup label="Bloco II — Trânsito">
                  <option>Legislação de Trânsito (CTB e Resoluções)</option>
                </optgroup>
                <optgroup label="Bloco III — Direito">
                  <option>Direito Administrativo</option>
                  <option>Direito Constitucional</option>
                  <option>Direito Penal</option>
                  <option>Direito Processual Penal</option>
                  <option>Legislação Especial</option>
                  <option>Direitos Humanos</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Ideia ou foco específico (opcional)
              </label>
              <textarea
                rows={3}
                value={textoBase}
                onChange={(e) => setTextoBase(e.target.value)}
                placeholder="Deixe em branco para a IA gerar livremente sobre a disciplina escolhida, ou digite um subtópico/artigo (ex: Crase, Atos Administrativos, Colisões)..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold px-5 py-2.5 rounded-lg text-sm transition"
            >
              {loading ? 'Gerando 5 questões Cebraspe...' : 'Gerar 5 Questões com IA'}
            </button>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              Caderno de Questões ({questoesFiltradas.length})
            </h2>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setFiltro('PENDENTES')}
                className={
                  filtro === 'PENDENTES'
                    ? 'px-3 py-1.5 rounded-lg border transition bg-amber-500 text-slate-950 font-bold border-amber-500'
                    : 'px-3 py-1.5 rounded-lg border transition bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }
              >
                Não Respondidas ({questoes.filter((q) => q.respostaUser === null).length})
              </button>
              <button
                type="button"
                onClick={() => setFiltro('ERRADAS')}
                className={
                  filtro === 'ERRADAS'
                    ? 'px-3 py-1.5 rounded-lg border transition bg-rose-600 text-white font-bold border-rose-500'
                    : 'px-3 py-1.5 rounded-lg border transition bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }
              >
                Erros ({erradas})
              </button>
              <button
                type="button"
                onClick={() => setFiltro('TODAS')}
                className={
                  filtro === 'TODAS'
                    ? 'px-3 py-1.5 rounded-lg border transition bg-slate-700 text-white font-bold border-slate-600'
                    : 'px-3 py-1.5 rounded-lg border transition bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }
              >
                Todas ({questoes.length})
              </button>
            </div>
          </div>

          {questoesFiltradas.length === 0 && (
            <p className="text-sm text-slate-500">
              {filtro === 'PENDENTES'
                ? 'Nenhuma questão pendente. Selecione uma disciplina acima e clique em Gerar 5 Questões com IA.'
                : 'Nenhuma questão encontrada neste filtro.'}
            </p>
          )}

          {questoesFiltradas.map((q) => (
            <div
              key={q.id}
              className="bg-slate-900 border border-slate-800 p-5 rounded-xl space-y-4"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="bg-slate-800 px-2.5 py-1 rounded text-amber-300">
                  {q.disciplina}
                </span>
                <span>Questão #{q.id}</span>
              </div>

              <p className="text-sm md:text-base leading-relaxed text-slate-100">{q.enunciado}</p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => responder(q.id, 'C')}
                  disabled={q.respostaUser !== null}
                  className={
                    q.respostaUser === 'C'
                      ? 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-blue-600 border-blue-500 text-white'
                      : 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-slate-950 border-slate-700 hover:border-slate-500'
                  }
                >
                  Certo
                </button>
                <button
                  type="button"
                  onClick={() => responder(q.id, 'E')}
                  disabled={q.respostaUser !== null}
                  className={
                    q.respostaUser === 'E'
                      ? 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-blue-600 border-blue-500 text-white'
                      : 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-slate-950 border-slate-700 hover:border-slate-500'
                  }
                >
                  Errado
                </button>
                <button
                  type="button"
                  onClick={() => responder(q.id, 'B')}
                  disabled={q.respostaUser !== null}
                  className={
                    q.respostaUser === 'B'
                      ? 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-slate-700 border-slate-500 text-white'
                      : 'px-4 py-1.5 rounded-lg text-sm font-medium border transition bg-slate-950 border-slate-700 hover:border-slate-500 text-slate-400'
                  }
                >
                  Deixar em Branco
                </button>
              </div>

              {q.respostaUser !== null && (
                <div
                  className={
                    q.respostaUser === 'B'
                      ? 'p-4 rounded-lg text-sm border bg-slate-800/60 border-slate-700 text-slate-300'
                      : q.acertou
                        ? 'p-4 rounded-lg text-sm border bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
                        : 'p-4 rounded-lg text-sm border bg-rose-950/50 border-rose-700/60 text-rose-200'
                  }
                >
                  <p>
                    {q.respostaUser === 'B'
                      ? 'Em Branco — Gabarito Oficial: ' + (q.gabarito === 'C' ? 'CERTO' : 'ERRADO')
                      : q.acertou
                        ? 'Você Acertou! (+1 ponto líquido)'
                        : 'Você Errou! (-1 ponto líquido) — Gabarito: ' +
                          (q.gabarito === 'C' ? 'CERTO' : 'ERRADO')}
                  </p>
                  <p>{q.justificativa}</p>
                </div>
              )}
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
