/**
 * Distills tool output by performing "middle-out" truncation if it exceeds 
 * a certain line limit.
 */
export function distillOutput(output: string, maxLines: number = 100): string {
  const lines = output.split('\n');
  if (lines.length <= maxLines) {
    return output;
  }

  const half = Math.floor(maxLines / 2);
  const start = lines.slice(0, half).join('\n');
  const end = lines.slice(-half).join('\n');
  const omitted = lines.length - maxLines;

  return `${start}\n\n[... ${omitted} lines omitted ...]\n\n${end}`;
}
