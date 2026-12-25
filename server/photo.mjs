// Accept only small, self-contained JPEGs produced by the photo tools in the page.
// Do not retain EXIF, location, comments, or application-specific metadata.
const prefix = 'data:image/jpeg;base64,'

export const profileImage = value => readImage(value, 300, 128)
export const jobImage = value => readImage(value, 1280, 300)

function readImage(value, side, kilobytes) {
  function requireImage(valid) {
    if (!valid) throw Object.assign(new Error(`Choose a JPEG up to ${side} × ${side} pixels and ${kilobytes} KB.`), { status: 400 })
  }
  requireImage(typeof value === 'string' && value.startsWith(prefix))
  const encoded = value.slice(prefix.length)
  const data = Buffer.from(encoded, 'base64')
  requireImage(data.length <= kilobytes * 1024 && data.toString('base64') === encoded &&
    data[0] === 0xff && data[1] === 0xd8)
  const image = [data.subarray(0, 2)]
  let offset = 2
  let frame = false
  let scan = false
  let quantisation = false
  let huffman = false
  while (offset + 2 <= data.length) {
    const start = offset
    requireImage(data[offset++] === 0xff)
    const marker = data[offset++]
    if (marker === 0xd9) {
      requireImage(scan && offset === data.length)
      image.push(data.subarray(start))
      return Buffer.concat(image)
    }
    requireImage(offset + 2 <= data.length)
    const length = data.readUInt16BE(offset)
    const end = offset + length
    requireImage(length >= 2 && end <= data.length)
    if (marker === 0xfe || (marker >= 0xe0 && marker <= 0xef)) {
      offset = end
      continue
    }
    if (marker === 0xc0 || marker === 0xc2) {
      requireImage(!frame && length >= 11 && data[offset + 2] === 8)
      const height = data.readUInt16BE(offset + 3)
      const width = data.readUInt16BE(offset + 5)
      const channels = data[offset + 7]
      requireImage(height && width && height <= side && width <= side &&
        [1, 3].includes(channels) && length === 8 + 3 * channels)
      frame = true
    } else if (marker === 0xdb) {
      requireImage(length >= 67)
      quantisation = true
    } else if (marker === 0xc4) {
      requireImage(length >= 20)
      huffman = true
    } else if (marker === 0xda) {
      requireImage(frame && quantisation && huffman && length >= 8)
      scan = true
    } else {
      requireImage(marker === 0xdd && length === 4)
    }
    offset = end
    if (marker === 0xda) {
      // Entropy data may contain stuffed FF bytes and restart markers.
      while (offset + 1 < data.length) {
        if (data[offset] !== 0xff) offset++
        else if (data[offset + 1] === 0 || (data[offset + 1] & 0xf8) === 0xd0) offset += 2
        else break
      }
      requireImage(offset > end)
    }
    image.push(data.subarray(start, offset))
  }
  requireImage(false)
}
