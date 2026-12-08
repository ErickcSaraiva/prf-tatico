import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { id, respostaUser } = await request.json();

    const questao = await prisma.questao.findUnique({ where: { id } });
    if (!questao) {
      return NextResponse.json({ error: 'Questão não encontrada' }, { status: 404 });
    }

    const acertou = respostaUser === 'B' ? null : respostaUser === questao.gabarito;

    const atualizada = await prisma.questao.update({
      where: { id },
      data: {
        respostaUser,
        acertou,
      },
    });

    return NextResponse.json(atualizada);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
