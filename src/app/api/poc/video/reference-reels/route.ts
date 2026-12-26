import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function slugifyRubro(rubro?: string | null): string {
  return (rubro || 'general')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

const ALLOWED_EXTS = ['.mp4', '.mov', '.webm'];

export async function GET(req: NextRequest) {
  try {
    const rubroParam = req.nextUrl.searchParams.get('rubro') || 'general';
    const slug = slugifyRubro(rubroParam);
    const dirPath = path.join(process.cwd(), 'public', 'video-refs', slug);

    if (!fs.existsSync(dirPath)) {
      return NextResponse.json({ success: true, rubroSlug: slug, reels: [] });
    }

    const files = fs
      .readdirSync(dirPath)
      .filter((f) => ALLOWED_EXTS.some((ext) => f.toLowerCase().endsWith(ext)))
      .map((name) => {
        const stat = fs.statSync(path.join(dirPath, name));
        return {
          name,
          url: `/video-refs/${slug}/${encodeURIComponent(name)}`,
          sizeMb: Math.round((stat.size / (1024 * 1024)) * 10) / 10,
          updatedAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return NextResponse.json({ success: true, rubroSlug: slug, reels: files });
  } catch (error: any) {
    console.error('[api/poc/video/reference-reels GET] Error:', error);
    return NextResponse.json({ error: error?.message || 'Error al listar Reels de referencia.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const rubro = String(formData.get('rubro') || 'general');

    if (!file) {
      return NextResponse.json({ error: 'Debes seleccionar un archivo de video.' }, { status: 400 });
    }

    const ext = path.extname(file.name || '').toLowerCase() || '.mp4';
    if (!ALLOWED_EXTS.includes(ext)) {
      return NextResponse.json({ error: 'Solo se permiten archivos .mp4, .mov o .webm.' }, { status: 400 });
    }

    if (file.size > 40 * 1024 * 1024) {
      return NextResponse.json({ error: 'El video no puede superar los 40 MB.' }, { status: 400 });
    }

    const slug = slugifyRubro(rubro);
    const dirPath = path.join(process.cwd(), 'public', 'video-refs', slug);
    fs.mkdirSync(dirPath, { recursive: true });

    const existingCount = fs
      .readdirSync(dirPath)
      .filter((f) => ALLOWED_EXTS.some((ext) => f.toLowerCase().endsWith(ext))).length;
    if (existingCount >= 3) {
      return NextResponse.json(
        { error: 'Ya alcanzaste el máximo de 3 Reels de referencia para este rubro. Elimina uno para subir otro.' },
        { status: 400 }
      );
    }

    const safeBase = path
      .basename(file.name, ext)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .slice(0, 40) || 'ref_reel';
    const fileName = `${Date.now()}_${safeBase}${ext}`;
    const destPath = path.join(dirPath, fileName);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(destPath, buffer);

    return NextResponse.json({
      success: true,
      rubroSlug: slug,
      reel: {
        name: fileName,
        url: `/video-refs/${slug}/${encodeURIComponent(fileName)}`,
        sizeMb: Math.round((buffer.length / (1024 * 1024)) * 10) / 10,
      },
    });
  } catch (error: any) {
    console.error('[api/poc/video/reference-reels POST] Error:', error);
    return NextResponse.json({ error: error?.message || 'Error al subir el Reel de referencia.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const rubroParam = req.nextUrl.searchParams.get('rubro') || 'general';
    const fileName = req.nextUrl.searchParams.get('file') || '';

    if (!fileName || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
      return NextResponse.json({ error: 'Nombre de archivo inválido.' }, { status: 400 });
    }

    const slug = slugifyRubro(rubroParam);
    const targetPath = path.join(process.cwd(), 'public', 'video-refs', slug, fileName);

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[api/poc/video/reference-reels DELETE] Error:', error);
    return NextResponse.json({ error: error?.message || 'Error al eliminar el Reel.' }, { status: 500 });
  }
}
