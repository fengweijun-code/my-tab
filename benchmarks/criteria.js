// Shared by both self-contained HTML reports. Missing results never count as passes.
const thresholds = {
  fcp: [30,50], input: [25,40], switch: [null,16], paint: [80,150], gap: [16,33],
  cls: [null,null,0], requests: [null,null,0], longTasks: [null,null,0],
  animated:[null,null,0], backgroundCPU:[null,null,1]
}
function assessment(key, values) {
  const limits=thresholds[key]
  if (!limits) return ''
  const failures=[]
  for (const [i,limit] of limits.entries()) {
    if (limit===null) continue
    const label=['P50','P95','最大值'][i]
    if (!Number.isFinite(values[i])) failures.push(label+' 未测')
    else if (values[i]>limit) failures.push(label+' > '+limit)
  }
  return failures.length ? failures.join('，') : '达标'
}
function regression(key, current, reference) {
  if (!Number.isFinite(reference) || !Number.isFinite(current)) return ''
  const delta=current-reference
  if (['cls','requests','animated','longTasks'].includes(key)) return delta>0?'新增异常':''
  if (delta < (key==='heap'||key==='backgroundCPU'?1:5) || reference<=0) return ''
  const ratio=delta/reference
  return ratio>.2?'明显退化':ratio>.1?'退化警告':ratio>.05?'关注':''
}
