import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import {
  Button,
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/Button";
import { Input } from "@/components/Input";
import { Label } from "@/components/Label";
import { Textarea } from "@/components/Textarea";
import { Badge, type BadgeVariant } from "@/components/Badge";
import { Skeleton } from "@/components/Skeleton";
import { Separator } from "@/components/Separator";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/Card";
import { Switch } from "@/components/Switch";
import { Slider } from "@/components/Slider";
import { ScrollArea } from "@/components/ScrollArea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ToggleGroup";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/Dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/AlertDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/Tooltip";
import { Toaster } from "@/components/Toaster";
import { NativeSelect } from "@/components/NativeSelect";
import { ColorInput } from "@/components/ColorInput";
import { SearchBox } from "@/components/SearchBox";
import { Field } from "@/components/Field";
import { Fieldset } from "@/components/Fieldset";
import { SwitchRow } from "@/components/SwitchRow";
import { Avatar } from "@/components/Avatar";
import { Kbd } from "@/components/Kbd";
import { BulkBar } from "@/components/BulkBar";
import { ErrorState, EmptyState, GridSkeleton, ListSkeleton } from "@/components/states";
import { LuCheck, LuEllipsis, LuMoon, LuPlus, LuSun, LuTrash2 } from "react-icons/lu";
import "@/styles/styles.css";

const VARIANTS: ButtonVariant[] = [
  "default",
  "tally",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
];

const SIZES: ButtonSize[] = [
  "default",
  "xs",
  "sm",
  "lg",
  "icon",
  "icon-xs",
  "icon-sm",
  "icon-lg",
];

const BADGES: BadgeVariant[] = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "signal",
  "veil",
];

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-ink-900 p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
      <header className="flex flex-col gap-1">
        <h2 className="text-xs font-semibold tracking-[-0.005em] text-ink-200">{title}</h2>
        {note ? <p className="text-xs text-ink-400">{note}</p> : null}
      </header>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-white/[0.05] py-3 last:border-b-0">
      <span className="numeral w-32 shrink-0 text-xs text-ink-400">{label}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function ButtonShowcase() {
  return (
    <>
      <Section title="Button · variantes" note="Tamanho default.">
        {VARIANTS.map((variant) => (
          <Row key={variant} label={variant}>
            <Button variant={variant}>Salvar cena</Button>
            <Button variant={variant} disabled>
              Desabilitado
            </Button>
            <Button variant={variant}>
              <LuPlus size={14} />
              Com ícone
            </Button>
          </Row>
        ))}
      </Section>

      <Section title="Button · tamanhos">
        {SIZES.map((size) => {
          const isIcon = size.startsWith("icon");
          return (
            <Row key={size} label={size}>
              <Button variant="outline" size={size} aria-label="Exemplo">
                {isIcon ? <LuTrash2 size={14} /> : "Outline"}
              </Button>
              <Button variant="ghost" size={size} aria-label="Exemplo">
                {isIcon ? <LuEllipsis size={14} /> : "Ghost"}
              </Button>
              <Button variant="tally" size={size} aria-label="Exemplo">
                {isIcon ? <LuCheck size={14} /> : "Tally"}
              </Button>
            </Row>
          );
        })}
      </Section>

      <Section title="Button · estados e link">
        <Row label="aria-expanded">
          <Button variant="outline" aria-haspopup="menu" aria-expanded={false}>
            Fechado
          </Button>
          <Button variant="outline" aria-haspopup="menu" aria-expanded>
            Aberto
          </Button>
        </Row>
        <Row label="buttonVariants()">
          <a href="#" className={buttonVariants()}>
            Link default
          </a>
          <a href="#" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Link ghost sm
          </a>
        </Row>
        <Row label="className vence">
          <Button variant="outline" className="h-12">
            h-12
          </Button>
          <Button variant="outline">h-9 padrão</Button>
        </Row>
      </Section>
    </>
  );
}

function FormShowcase() {
  const [text, setText] = useState("Goblin batedor");
  const [notes, setNotes] = useState("Ataca em bando, foge com menos de 5 PV.");

  return (
    <Section title="Input · Label · Textarea" note="Inclui o estado aria-invalid.">
      <div className="grid gap-4 py-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sb-name">Nome do token</Label>
          <Input
            id="sb-name"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sb-size">Tamanho (número)</Label>
          <Input id="sb-size" type="number" defaultValue={80} min={24} max={240} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sb-mail">E-mail inválido</Label>
          <Input id="sb-mail" type="email" defaultValue="não-é-email" aria-invalid />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sb-off">Desabilitado</Label>
          <Input id="sb-off" defaultValue="Somente leitura" disabled />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="sb-notes">Anotações</Label>
          <Textarea
            id="sb-notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </div>
    </Section>
  );
}

function ControlsShowcase() {
  const [on, setOn] = useState(true);
  const [small, setSmall] = useState(false);
  const [opacity, setOpacity] = useState(0.6);
  const [size, setSize] = useState(80);
  const [fit, setFit] = useState("cover");
  const [frame, setFrame] = useState("circle");
  const [committed, setCommitted] = useState<number | null>(null);

  return (
    <>
      <Section title="Switch">
        <Row label="default">
          <Switch checked={on} onCheckedChange={setOn} aria-label="Ligado" />
          <span className="text-sm text-ink-300">{on ? "ligado" : "desligado"}</span>
        </Row>
        <Row label="sm">
          <Switch size="sm" checked={small} onCheckedChange={setSmall} aria-label="Pequeno" />
        </Row>
        <Row label="disabled">
          <Switch checked disabled aria-label="Travado" />
          <Switch checked={false} disabled aria-label="Travado" />
        </Row>
      </Section>

      <Section title="Slider" note="Valor é número; onValueCommitted dispara ao soltar.">
        <Row label="opacidade">
          <div className="w-64">
            <Slider
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              aria-label="Opacidade"
              onValueChange={(value) =>
                setOpacity(typeof value === "number" ? value : value[0])
              }
            />
          </div>
          <span className="numeral text-xs text-ink-300">{opacity.toFixed(2)}</span>
        </Row>
        <Row label="tamanho">
          <div className="w-64">
            <Slider
              min={24}
              max={240}
              step={2}
              value={size}
              aria-label="Tamanho"
              onValueChange={(value) => setSize(typeof value === "number" ? value : value[0])}
              onValueCommitted={(value) =>
                setCommitted(typeof value === "number" ? value : value[0])
              }
            />
          </div>
          <span className="numeral text-xs text-ink-300">
            {size} · commit: {committed ?? "—"}
          </span>
        </Row>
        <Row label="disabled">
          <div className="w-64">
            <Slider min={0} max={100} value={40} disabled aria-label="Travado" />
          </div>
        </Row>
      </Section>

      <Section
        title="ToggleGroup"
        note="spacing={0} é o visual segmented usado nos 11 lugares do app."
      >
        <Row label="spacing 0 outline">
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[fit]}
            onValueChange={(value) => value[0] && setFit(value[0])}
            aria-label="Ajuste"
          >
            <ToggleGroupItem value="cover">Cover</ToggleGroupItem>
            <ToggleGroupItem value="contain">Contain</ToggleGroupItem>
            <ToggleGroupItem value="stretch">Stretch</ToggleGroupItem>
          </ToggleGroup>
          <span className="numeral text-xs text-ink-300">{fit}</span>
        </Row>
        <Row label="spacing 0 ícones">
          <ToggleGroup
            spacing={0}
            value={[frame]}
            onValueChange={(value) => value[0] && setFrame(value[0])}
            aria-label="Moldura"
          >
            <ToggleGroupItem value="circle" aria-label="Círculo">
              <LuSun size={14} />
            </ToggleGroupItem>
            <ToggleGroupItem value="square" aria-label="Quadrado">
              <LuMoon size={14} />
            </ToggleGroupItem>
            <ToggleGroupItem value="none" aria-label="Nenhuma">
              <LuCheck size={14} />
            </ToggleGroupItem>
          </ToggleGroup>
          <span className="numeral text-xs text-ink-300">{frame}</span>
        </Row>
        <Row label="spacing 2 (padrão)">
          <ToggleGroup variant="outline" value={[fit]} onValueChange={(v) => v[0] && setFit(v[0])}>
            <ToggleGroupItem value="cover">Cover</ToggleGroupItem>
            <ToggleGroupItem value="contain">Contain</ToggleGroupItem>
          </ToggleGroup>
        </Row>
      </Section>
    </>
  );
}

function SurfacesShowcase() {
  return (
    <>
      <Section title="Badge · Separator · Skeleton">
        <Row label="badges">
          {BADGES.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </Row>
        <Row label="separator">
          <div className="flex w-64 items-center gap-3">
            <span className="text-sm text-ink-300">Antes</span>
            <Separator orientation="vertical" className="h-5" />
            <span className="text-sm text-ink-300">Depois</span>
          </div>
        </Row>
        <Row label="skeleton">
          <div className="flex w-72 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </Row>
      </Section>

      <Section title="Card">
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Cripta afogada</CardTitle>
              <CardDescription>3 mesas · 2 prontas</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-ink-300">
                Tamanho default, com header, content e footer.
              </p>
            </CardContent>
            <CardFooter className="gap-2">
              <Button variant="tally" size="sm">
                Abrir
              </Button>
              <Button variant="ghost" size="sm">
                Renomear
              </Button>
            </CardFooter>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Mesa vazia</CardTitle>
              <CardDescription>size=&quot;sm&quot;</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="outline">Vazia</Badge>
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section title="ScrollArea" note="Usa o scrollbar global do styles.css.">
        <ScrollArea className="h-40 w-full rounded-md border border-line-strong bg-ink-850">
          <ul className="flex flex-col p-2">
            {Array.from({ length: 20 }, (_, index) => (
              <li
                key={index}
                className="flex items-center justify-between rounded-sm px-2 py-1.5 text-sm text-ink-200 hover:bg-ink-800"
              >
                <span>Token {index + 1}</span>
                <span className="numeral text-xs text-ink-400">{(index + 1) * 10} px</span>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </Section>
    </>
  );
}

function OverlaysShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);

  return (
    <Section
      title="Dialog · AlertDialog · DropdownMenu · Tooltip · Toaster"
      note="Estes quatro rodam sobre o Base UI (foco, portal, teclado, posicionamento)."
    >
      <Row label="dialog">
        <Button variant="outline" onClick={() => setDialogOpen(true)}>
          Abrir Dialog
        </Button>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova campanha</DialogTitle>
              <DialogDescription>
                Dê um nome para a campanha. Você pode mudar depois.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sb-camp">Nome</Label>
              <Input id="sb-camp" defaultValue="A Ordem em Ruínas" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button variant="tally" onClick={() => setDialogOpen(false)}>
                Criar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Row>

      <Row label="alert-dialog">
        <Button variant="destructive" onClick={() => setAlertOpen(true)}>
          Excluir mesa
        </Button>
        <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir esta mesa?</AlertDialogTitle>
              <AlertDialogDescription>
                A mesa vai para a lixeira. Você pode restaurar depois.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => setAlertOpen(false)}>
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Row>

      <Row label="dropdown-menu">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" aria-label="Ações" />}
          >
            Ações
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Mesa</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => toast("Renomear")}>
                Renomear
                <DropdownMenuShortcut>F2</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast("Duplicar")}>Duplicar</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={() => toast.error("Excluída")}>
                <LuTrash2 size={14} />
                Excluir
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </Row>

      <Row label="tooltip">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label="Excluir" />}
            >
              <LuTrash2 size={14} />
            </TooltipTrigger>
            <TooltipContent side="top">Excluir token</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </Row>

      <Row label="toaster">
        <Button variant="outline" size="sm" onClick={() => toast.success("Cena salva")}>
          success
        </Button>
        <Button variant="outline" size="sm" onClick={() => toast.error("Falha ao sincronizar")}>
          error
        </Button>
        <Button variant="outline" size="sm" onClick={() => toast("Mesa duplicada")}>
          neutro
        </Button>
      </Row>
    </Section>
  );
}

function PickersShowcase() {
  const [system, setSystem] = useState("ordem");
  const [color, setColor] = useState("#4169e1");
  const [query, setQuery] = useState("goblin");

  return (
    <Section
      title="NativeSelect · ColorInput · SearchBox · Field"
      note="Todos compartilham a superfície e o foco do Input."
    >
      <Row label="lado a lado">
        <Input className="w-52" defaultValue="Cripta afogada" aria-label="Nome" />
        <NativeSelect
          className="w-52"
          aria-label="Sistema"
          value={system}
          onChange={(event) => setSystem(event.target.value)}
        >
          <option value="ordem">Ordem Paranormal</option>
          <option value="livre">Sistema livre</option>
        </NativeSelect>
        <ColorInput
          className="w-20"
          aria-label="Cor"
          value={color}
          onChange={(event) => setColor(event.target.value)}
        />
      </Row>

      <Row label="search-box">
        <SearchBox
          className="max-w-80"
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar token"
          label="Buscar token"
        />
      </Row>

      <Row label="field">
        <Field label="Nome da mesa" hint="Aparece na tela do jogador." className="w-64">
          <Input defaultValue="Porão do sanatório" />
        </Field>
        <Field label="Escuridão" className="w-64">
          <NativeSelect defaultValue="noite">
            <option value="dia">Dia</option>
            <option value="noite">Noite</option>
          </NativeSelect>
        </Field>
      </Row>

      <Row label="disabled">
        <NativeSelect className="w-52" disabled defaultValue="ordem">
          <option value="ordem">Ordem Paranormal</option>
        </NativeSelect>
        <ColorInput className="w-20" disabled defaultValue="#8497ad" />
      </Row>
    </Section>
  );
}

function ContainersShowcase() {
  const [memory, setMemory] = useState(true);
  const [ducking, setDucking] = useState(false);

  return (
    <>
      <Section title="Fieldset · SwitchRow" note="Fieldset agora fala a mesma língua do Card.">
        <Fieldset title="Preferências" note="Valem para todas as mesas desta conta.">
          <SwitchRow label="Memória de exploração" hint="Áreas já reveladas voltam como penumbra.">
            <Switch checked={memory} onCheckedChange={setMemory} />
          </SwitchRow>
          <SwitchRow label="Abaixar música em efeitos">
            <Switch checked={ducking} onCheckedChange={setDucking} />
          </SwitchRow>
        </Fieldset>
        <Fieldset tone="danger" title="Zona de perigo" note="Não há como desfazer.">
          <div>
            <Button variant="destructive" size="sm">
              <LuTrash2 size={14} />
              Excluir conta
            </Button>
          </div>
        </Fieldset>
      </Section>

      <Section title="Avatar · Kbd · BulkBar">
        <Row label="avatar">
          <Avatar initial="E" />
          <Avatar initial="M" size="lg" />
        </Row>
        <Row label="kbd">
          <span className="flex items-center gap-1.5 text-xs text-ink-300">
            Abrir biblioteca <Kbd>B</Kbd>
          </span>
          <span className="flex items-center gap-1.5 text-xs text-ink-300">
            Recolher menu <Kbd>[</Kbd>
          </span>
        </Row>
        <Block label="bulk-bar">
          <BulkBar
            count={3}
            noun="token selecionado"
            pluralNoun="tokens selecionados"
            onSelectAll={() => undefined}
            onClear={() => undefined}
            onDelete={() => undefined}
          />
        </Block>
      </Section>
    </>
  );
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-white/[0.05] py-3 last:border-b-0">
      <span className="numeral text-xs text-ink-400">{label}</span>
      {children}
    </div>
  );
}

function StatesShowcase() {
  return (
    <Section title="Estados" note="Carregando, erro e vazio.">
      <Block label="list-skeleton">
        <ListSkeleton rows={3} />
      </Block>
      <Block label="grid-skeleton">
        <GridSkeleton tiles={4} />
      </Block>
      <Block label="error">
        <ErrorState message="A mesa não respondeu a tempo." onRetry={() => undefined} />
      </Block>
      <Block label="empty">
        <EmptyState
          title="Nenhuma cena"
          description="Crie a primeira cena ou solte um mapa aqui para começar."
          actions={<Button size="sm">Nova cena</Button>}
          hint="Você também pode importar um documento JSON."
        />
      </Block>
    </Section>
  );
}

function Sandbox() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-8">
      <header className="flex flex-col gap-1">
        <h1 className="display-title text-4xl text-paper">
          Componentes
        </h1>
        <p className="text-sm text-ink-400">
          30 componentes próprios em src/components. Os 4 de overlay usam Base UI por baixo; o
          resto é vanilla.
        </p>
      </header>
      <ButtonShowcase />
      <FormShowcase />
      <ControlsShowcase />
      <PickersShowcase />
      <ContainersShowcase />
      <StatesShowcase />
      <SurfacesShowcase />
      <OverlaysShowcase />
      <Toaster position="top-center" theme="dark" visibleToasts={3} />
    </main>
  );
}

createRoot(document.getElementById("sandbox-root")!).render(
  <StrictMode>
    <Sandbox />
  </StrictMode>,
);
