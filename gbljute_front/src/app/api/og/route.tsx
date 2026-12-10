import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export const alt = 'GBL Jute';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const MAX_TITLE = 90;
const MAX_DESCRIPTION = 160;

const clamp = (value: string, max: number) => {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
};

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = clamp(searchParams.get('title') || 'GBL Jute', MAX_TITLE);
  const description = clamp(
    searchParams.get('description') || 'Natural fibre. European craftsmanship.',
    MAX_DESCRIPTION,
  );
  const kicker = clamp(searchParams.get('kicker') || 'GBL JUTE', 40);
  const image = searchParams.get('image');
  const showImage = Boolean(image && /^https?:\/\//i.test(image));

  return new ImageResponse(
    (
      <div
        tw="flex h-full w-full"
        style={{ backgroundColor: '#1a1a1a', color: '#fbf9f5' }}
      >
        <div tw="flex w-[58%] flex-col justify-between p-16">
          <div tw="flex flex-col">
            <div
              tw="flex items-center text-[18px] font-semibold tracking-[0.28em]"
              style={{ color: '#c4a574' }}
            >
              {kicker}
            </div>
            <div tw="mt-8 text-[58px] font-bold leading-[1.08]">{title}</div>
            <div
              tw="mt-6 text-[26px] leading-[1.4]"
              style={{ color: '#d9d0c3' }}
            >
              {description}
            </div>
          </div>
          <div tw="flex items-center">
            <div tw="h-3 w-16" style={{ backgroundColor: '#c4a574' }} />
            <div tw="ml-4 text-[20px]" style={{ color: '#8b9a7d' }}>
              Natural fibre · Made for Europe
            </div>
          </div>
        </div>
        <div tw="flex h-full w-[42%] items-center justify-center p-10">
          {showImage && image ? (
            <img
              src={image}
              alt=""
              width={420}
              height={520}
              tw="h-[520px] w-[420px] object-cover"
              style={{ border: '1px solid #c4a574' }}
            />
          ) : (
            <div
              tw="flex h-[520px] w-[420px] flex-col items-center justify-center"
              style={{ backgroundColor: '#2a2722', border: '1px solid #c4a574' }}
            >
              <div tw="text-[22px] tracking-[0.24em]" style={{ color: '#c4a574' }}>
                JUTE
              </div>
              <div tw="mt-4 text-[36px] font-bold">Bags & home</div>
              <div tw="mt-3 text-[20px]" style={{ color: '#8b9a7d' }}>
                B2B wholesale
              </div>
            </div>
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
