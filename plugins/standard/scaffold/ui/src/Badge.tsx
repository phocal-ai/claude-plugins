export type Tone = "neutral" | "warning"

const tones = {
  neutral: "rounded bg-gray-100 px-2 text-gray-900",
  warning: "rounded bg-amber-100 px-2 text-amber-900"
} as const

export const badgeClass = (tone: Tone): string => tones[tone]

export const Badge = ({ tone, label }: { readonly tone: Tone; readonly label: string }) => (
  <span className={badgeClass(tone)}>{label}</span>
)
