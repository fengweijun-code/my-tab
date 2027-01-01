async ([widths,jpeg]) => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const base = document.createElement('canvas')
  base.width = 3840
  base.height = 2160
  const draw = base.getContext('2d')
  const file = document.querySelector('input').files[0]
  if (file) {
    const img = await createImageBitmap(file)
    const scale = Math.max(base.width/img.width,base.height/img.height)
    const w = img.width * scale, h = img.height * scale
    draw.drawImage(img,(base.width-w)/2,(base.height-h)/2,w,h)
    img.close()
  } else {
    // Deterministic test card with high frequencies, flat areas and texture.
    let seed = 1234
    const pixels = draw.createImageData(base.width,base.height)
    for (let y=0, i=0;y<base.height;y++) for (let x=0;x<base.width;x++,i+=4) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0
      const noise = (seed/4294967296-.5)*26
      const grid = ((x>>5)^(y>>5))&1
      pixels.data[i] = 32+noise+grid*23
      pixels.data[i+1] = 68+y/20+noise
      pixels.data[i+2] = 100+x/40+noise
      pixels.data[i+3] = 255
    }
    draw.putImageData(pixels,0,0)
  }
  const files = {}
  for (const w of widths) {
    canvas.width=w
    canvas.height=w*9/16
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(base,0,0,w,canvas.height)
    if(jpeg) files['jpeg'+w]=canvas.toDataURL('image/jpeg',.88).split(',')[1]
    files[w]=canvas.toDataURL('image/webp',.88).split(',')[1]
  }
  return files
}
