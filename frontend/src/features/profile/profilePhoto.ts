const photoSize = 256
const maxInputBytes = 10 * 1024 * 1024
const formats = ['image/jpeg', 'image/png', 'image/webp']

export async function prepareProfilePhoto(file: File): Promise<string> {
  if (!formats.includes(file.type) || file.size > maxInputBytes) {
    throw new Error('10MB 이하의 JPG, PNG 또는 WebP 이미지를 선택해 주세요.')
  }

  const localURL = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = localURL
    await image.decode()
    const crop = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = photoSize
    const context = canvas.getContext('2d')
    if (!crop || !context) throw new Error()
    context.fillStyle = '#fff'
    context.fillRect(0, 0, photoSize, photoSize)
    context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, photoSize, photoSize)
    const photo = canvas.toDataURL('image/jpeg', 0.8)
    if (!photo.startsWith('data:image/jpeg;base64,') || photo.length > 120000) throw new Error()
    return photo
  } catch {
    throw new Error('프로필 사진을 처리하지 못했습니다. 다른 이미지를 선택해 주세요.')
  } finally {
    URL.revokeObjectURL(localURL)
  }
}
