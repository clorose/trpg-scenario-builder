const MAX_SIDE = 1400;

/** 고른 그림을 줄여서 시나리오 파일 안에 담을 수 있는 글자로 바꾼다. 그림은 이 컴퓨터 밖으로 나가지 않는다. */
export async function readPicture(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("이 브라우저가 열 수 없는 그림이에요. JPG나 PNG로 바꿔서 넣어 주세요.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.82);
  // webp로 저장하지 못하는 브라우저는 png를 돌려준다.
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}
