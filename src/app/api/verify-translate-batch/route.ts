/**
 * DEPRECATED: Hậu kiểm đã chuyển vào process-translate (mỗi ảnh: Gemini → OCR → overlay ngay).
 */

import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({ error: 'Endpoint đã ngưng hoạt động.', deprecated: true }, { status: 410 })
}
