import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const modo = body?.modo;

    if (modo === 'APAGAR_TUDO') {
      await prisma.questao.deleteMany({});
    } else {
      await prisma.questao.updateMany({
        data: {
          respostaUser: null,
          acertou: null,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error('Erro na rota /api/zerar:', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
