// Pure helpers shared by the browser (plan builder) and the server. No Node-only imports here.

export interface ParsedCaption {
  day: number;
  caption: string;
  fbCaption?: string;
}

/**
 * Captions file format (Markdown or plain text):
 *
 *   ## Day 1
 *   Caption text for both platforms.
 *   #hashtags
 *
 *   ## Day 2
 *   Shared first line
 *   IG: Instagram-only text
 *   FB: Facebook-only text
 *
 * Text before IG:/FB: is shared. "## Day 3 - Mon 9 Dec" style headings also work.
 */
export function parseCaptions(md: string): ParsedCaption[] {
  const out: ParsedCaption[] = [];
  const head = /^#{1,4}\s*day\s*0*(\d{1,3})\b.*$/i;
  let day: number | null = null;
  let body: string[] = [];

  const flush = () => {
    if (day === null) return;
    const common: string[] = [];
    const fb: string[] = [];
    const ig: string[] = [];
    let mode: "common" | "fb" | "ig" = "common";
    for (const line of body) {
      const m = line.match(/^\s*(fb|facebook|ig|instagram)\s*:\s*(.*)$/i);
      if (m) {
        mode = /^f/i.test(m[1]) ? "fb" : "ig";
        (mode === "fb" ? fb : ig).push(m[2]);
      } else {
        (mode === "common" ? common : mode === "fb" ? fb : ig).push(line);
      }
    }
    const clean = (a: string[]) => a.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const hasFb = fb.length > 0;
    const hasIg = ig.length > 0;
    const caption = clean([...common, ...(hasIg ? ig : [])]);
    const fbCaption = hasFb ? clean([...common, ...fb]) : undefined;
    if (caption || fbCaption) out.push({ day, caption: caption || fbCaption || "", fbCaption });
  };

  for (const line of md.replace(/\r\n/g, "\n").split("\n")) {
    const m = line.match(head);
    if (m) {
      flush();
      day = parseInt(m[1], 10);
      body = [];
    } else if (day !== null && !/^\s*---+\s*$/.test(line)) {
      body.push(line);
    }
  }
  flush();
  return out;
}

/** "day-03-2.jpg" -> 3, "05.png" -> 5, "d7-cover.jpg" -> null (must start with a number or "day"). */
export function dayFromFilename(name: string): number | null {
  const base = name.replace(/^.*[\\/]/, "");
  const m = base.match(/^(?:day[-_ ]?)?0*(\d{1,3})(?=$|[-_ .a-z])/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n >= 1 ? n : null;
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/** Add n days to a YYYY-MM-DD date. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const IG_MIN_RATIO = 0.8; // 4:5
export const IG_MAX_RATIO = 1.91;
export const MAX_CAPTION = 2200;

export const AI_PROMPT = `Write a 30-day Instagram and Facebook post plan for Signage World Hisar (signage, LED boards, ACP boards, acrylic letters, neon signs, CNC cutting).
Rules: each caption is 1-2 short lines plus a call to action (WhatsApp 82955 67765) plus 3-5 hashtags. No false claims. Mix: project showcase, how it is made, tips, offers, customer shop-front stories.
Format exactly like this, one block per day, nothing else:

## Day 1
Caption text here.
#hashtag1 #hashtag2

## Day 2
Caption text here.
#hashtag1 #hashtag2`;
