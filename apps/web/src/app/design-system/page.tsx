import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
  TypingDots,
} from "@zchat/ui";

const colors = [
  { name: "accent", className: "bg-accent" },
  { name: "foreground", className: "bg-foreground" },
  { name: "muted-foreground", className: "bg-muted-foreground" },
  { name: "border", className: "bg-border" },
  { name: "muted", className: "bg-muted" },
  { name: "surface", className: "bg-surface" },
  { name: "background", className: "bg-background" },
  { name: "danger", className: "bg-danger" },
];

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-12 p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Design system</h1>
        <p className="text-muted-foreground">Raised buttons, Espresso accent, white and warm-grey surfaces.</p>
      </header>

      <Section title="Colors">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colors.map((color) => (
            <div key={color.name} className="flex flex-col gap-2">
              <div className={`h-14 rounded-lg border border-border ${color.className}`} />
              <span className="text-sm text-muted-foreground">{color.name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Send</Button>
          <Button variant="secondary">Upload doc</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="icon" aria-label="Send">
            <SendIcon />
          </Button>
          <Button variant="secondary">
            <PlusIcon />
            New chat
          </Button>
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ds-email">Email</Label>
            <Input id="ds-email" type="email" placeholder="you@example.com" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ds-invalid">With an error</Label>
            <Input id="ds-invalid" aria-invalid defaultValue="not-an-email" />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="ds-message">Message</Label>
            <Textarea id="ds-message" placeholder="Ask something about your docs…" />
          </div>
        </div>
      </Section>

      <Section title="Typing dots">
        <div className="flex items-center gap-6 text-muted-foreground">
          <TypingDots label="Thinking" />
          <span className="flex items-center gap-2 text-sm">
            Searching your documents
            <TypingDots />
          </span>
        </div>
      </Section>

      <Section title="Card">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Employee handbook.pdf</CardTitle>
            <CardDescription>Uploaded today · 42 pages</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Ready to chat. Ask about leave policy, benefits or onboarding.
          </CardContent>
          <CardFooter>
            <Button size="sm">Open chat</Button>
            <Button size="sm" variant="ghost">
              Remove
            </Button>
          </CardFooter>
        </Card>
      </Section>
    </main>
  );
}
