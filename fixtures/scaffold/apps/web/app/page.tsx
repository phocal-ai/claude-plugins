import { Badge } from "@fixture-scaffold/ui/Badge"
import { Button } from "@fixture-scaffold/ui/Button"

export default function Home() {
  return (
    <main>
      <h1>scaffold</h1>
      <Badge tone="neutral" label="Ready" />
      <Button render={<a href="https://ui-sdk.dev/docs">UI SDK docs</a>} />
    </main>
  )
}
