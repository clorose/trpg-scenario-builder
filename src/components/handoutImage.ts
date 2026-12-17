const WIDTH = 1000;
const PAD = 70;

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const source of text.replaceAll("**", "").split("\n")) {
    let line = "";
    for (const word of source.split(/(?<=\s)/)) {
      if (line && context.measureText(line + word).width > width) {
        lines.push(line);
        line = "";
      }
      line += word;
      while (context.measureText(line).width > width) {
        let cut = line.length - 1;
        while (cut > 1 && context.measureText(line.slice(0, cut)).width > width) cut -= 1;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

/** 배포 자료만 담은 그림 파일을 내려받는다. */
export async function saveHandoutImage(title: string, text: string, image?: string) {
  const titleFont = '900 44px "Noto Serif KR", serif';
  const textFont = '400 28px "Noto Serif KR", serif';
  await Promise.all([document.fonts.load(titleFont, title), document.fonts.load(textFont, text)]);
  let picture: HTMLImageElement | undefined;
  if (image) {
    picture = new Image();
    picture.src = image;
    await picture.decode();
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  const inner = WIDTH - PAD * 2;
  context.font = titleFont;
  const titleLines = wrap(context, title, inner);
  context.font = textFont;
  const textLines = text ? wrap(context, text, inner) : [];
  const scale = picture ? Math.min(1, inner / picture.width) : 1;
  const pictureHeight = picture ? picture.height * scale + 36 : 0;

  canvas.width = WIDTH;
  canvas.height = PAD * 2 + titleLines.length * 60 + 36 + pictureHeight + textLines.length * 50;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#151412";
  context.lineWidth = 3;
  context.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
  context.fillStyle = "#151412";
  context.textBaseline = "top";
  let y = PAD;
  context.font = titleFont;
  for (const line of titleLines) {
    context.fillText(line, PAD, y);
    y += 60;
  }
  context.fillRect(PAD, y + 4, inner, 2);
  y += 36;
  if (picture) {
    context.drawImage(picture, PAD + (inner - picture.width * scale) / 2, y, picture.width * scale, picture.height * scale);
    y += pictureHeight;
  }
  context.font = textFont;
  for (const line of textLines) {
    context.fillText(line, PAD, y);
    y += 50;
  }
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${title.replace(/[\\/:*?"<>|]/g, "_") || "배포 자료"}.png`;
  link.click();
}
