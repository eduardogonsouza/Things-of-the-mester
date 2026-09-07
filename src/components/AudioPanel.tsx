import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { AudioLibraryItem, AudioTrackKind, SceneAudio } from "../model";
import type { AudioEngineState } from "../audio/audioEngine";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronIcon,
  CloseIcon,
  LinkIcon,
  MusicIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  QueueIcon,
  SettingsIcon,
  ShuffleIcon,
  SpeakerIcon,
  SpeakerOffIcon,
  StopIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";

export interface AudioPanelProps {
  library: AudioLibraryItem[];
  sceneAudio: SceneAudio;
  sceneName: string;
  engine: AudioEngineState;
  masterVolume: number;
  muted: boolean;
  crossfadeMs: number;
  duckingEnabled: boolean;
  onClose: () => void;
  onSetMasterVolume: (volume: number) => void;
  onToggleMuted: () => void;
  onSetCrossfadeMs: (ms: number) => void;
  onToggleDucking: () => void;
  onImportFiles: (kind: AudioTrackKind) => void;
  onAddUrl: (url: string, kind: AudioTrackKind) => void;
  onPatchItem: (itemId: string, patch: Partial<AudioLibraryItem>) => void;
  onDeleteItem: (itemId: string) => void;
  onPatchSceneAudio: (patch: Partial<SceneAudio>) => void;
  onSeekSoundtrack: (time: number) => void;
  onTogglePlayback: () => void;
  onPlayEffect: (itemId: string) => void;
  onStopEffect: (itemId: string) => void;
  onResumeBlocked: () => void;
  onAddToPlaylist: (itemId: string) => void;
  onRemoveFromPlaylist: (itemId: string) => void;
  onReorderPlaylist: (itemId: string, direction: "up" | "down") => void;
  onToggleShuffle: () => void;
  onPlayPlaylist: () => void;
}

const CROSSFADE_OPTIONS: { value: string; ms: number; label: string }[] = [
  { value: "off", ms: 0, label: "Instantâneo" },
  { value: "short", ms: 300, label: "Curto" },
  { value: "medium", ms: 700, label: "Médio" },
  { value: "long", ms: 1500, label: "Longo" },
];

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatTime(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function AudioPanel({
  library,
  sceneAudio,
  sceneName,
  engine,
  masterVolume,
  muted,
  crossfadeMs,
  duckingEnabled,
  onClose,
  onSetMasterVolume,
  onToggleMuted,
  onSetCrossfadeMs,
  onToggleDucking,
  onImportFiles,
  onAddUrl,
  onPatchItem,
  onDeleteItem,
  onPatchSceneAudio,
  onSeekSoundtrack,
  onTogglePlayback,
  onPlayEffect,
  onStopEffect,
  onResumeBlocked,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onReorderPlaylist,
  onToggleShuffle,
  onPlayPlaylist,
}: AudioPanelProps) {
  const [tab, setTab] = useState<AudioTrackKind>("music");
  const [urlDraft, setUrlDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seekPreview, setSeekPreview] = useState<number | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const music = useMemo(
    () => library.filter((item) => item.kind === "music"),
    [library],
  );
  const effects = useMemo(
    () => library.filter((item) => item.kind === "sfx"),
    [library],
  );

  const items = tab === "music" ? music : effects;
  const unavailable = useMemo(
    () => new Set(engine.unavailableIds),
    [engine.unavailableIds],
  );
  const activeEffects = useMemo(
    () => new Set(engine.activeEffectIds),
    [engine.activeEffectIds],
  );
  const queuedIds = useMemo(
    () => new Set(sceneAudio.playlist),
    [sceneAudio.playlist],
  );
  const currentTrack =
    music.find((item) => item.id === sceneAudio.trackId) ?? null;
  const isCurrentTrackLoaded =
    currentTrack !== null && engine.soundtrackId === currentTrack.id;
  const seekDuration = isCurrentTrackLoaded ? engine.soundtrackDuration : 0;
  const seekPosition = Math.min(
    seekPreview ?? (isCurrentTrackLoaded ? engine.soundtrackCurrentTime : 0),
    seekDuration > 0 ? seekDuration : 0,
  );
  const isRotating =
    currentTrack !== null &&
    sceneAudio.playlist.length > 1 &&
    queuedIds.has(currentTrack.id);
  const playlistTracks = useMemo(
    () =>
      sceneAudio.playlist
        .map((id) => music.find((item) => item.id === id))
        .filter((item): item is AudioLibraryItem => item !== undefined),
    [sceneAudio.playlist, music],
  );

  const statusText = (() => {
    if (currentTrack === null) return "";
    if (unavailable.has(currentTrack.id)) return "Arquivo indisponível";
    if (engine.blocked) return "Bloqueada pelo navegador";
    if (!engine.soundtrackPlaying) return "Pausada";
    if (isRotating) return "Tocando · revezando na fila";
    return currentTrack.loop ? "Tocando em laço" : "Tocando uma vez";
  })();

  const submitUrl = () => {
    const value = urlDraft.trim();
    if (value.length === 0) return;
    onAddUrl(value, tab);
    setUrlDraft("");
  };

  const crossfadeValue =
    CROSSFADE_OPTIONS.find((option) => option.ms === crossfadeMs)?.value ??
    "medium";

  return (
    <aside className="library-panel audio-panel" aria-label="Áudio da mesa">
      <header className="library-header">
        <div className="library-heading">
          <span className="eyebrow">ÁUDIO</span>
          <div className="library-title-row">
            <h2>Trilha & Efeitos</h2>
            <span>
              {library.length} {library.length === 1 ? "faixa" : "faixas"}
            </span>
          </div>
        </div>
        <div className="library-header-actions">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={`icon-button subtle${showPrefs ? " is-active" : ""}`}
            aria-label="Preferências de reprodução"
            aria-pressed={showPrefs}
            onClick={() => setShowPrefs((current) => !current)}
          >
            <SettingsIcon size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="library-close icon-button subtle"
            aria-label="Fechar painel de áudio"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </Button>
        </div>
      </header>

      <div className="audio-master">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={muted ? "Reativar som" : "Silenciar"}
          aria-pressed={muted}
          className={`audio-mute${muted ? " is-muted" : ""}`}
          onClick={onToggleMuted}
        >
          {muted ? <SpeakerOffIcon size={16} /> : <SpeakerIcon size={16} />}
        </Button>
        <Slider
          aria-label="Volume geral"
          value={Math.round(masterVolume * 100)}
          min={0}
          max={100}
          step={1}
          onValueChange={(value) =>
            onSetMasterVolume(
              (typeof value === "number" ? value : value[0]) / 100,
            )
          }
        />
        <span className="audio-master-value">{percent(masterVolume)}</span>
      </div>

      {showPrefs ? (
        <section
          className="audio-prefs"
          aria-label="Preferências de reprodução"
        >
          <Label className="field">
            <span>Transição entre faixas</span>
            <ToggleGroup
              className="audio-crossfade"
              aria-label="Duração do fade entre faixas"
              value={[crossfadeValue]}
              onValueChange={(value) => {
                const option = CROSSFADE_OPTIONS.find(
                  (candidate) => candidate.value === value[0],
                );
                if (option) onSetCrossfadeMs(option.ms);
              }}
              variant="outline"
              spacing={0}
            >
              {CROSSFADE_OPTIONS.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value}>
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Label>

          <div className="library-toggle toggle-row">
            <span>
              <strong>Abaixar a música com efeitos</strong>
              <small>A trilha desce de volume enquanto um efeito toca.</small>
            </span>
            <Switch
              checked={duckingEnabled}
              onCheckedChange={onToggleDucking}
              aria-label="Abaixar a trilha ao tocar efeitos"
            />
          </div>
        </section>
      ) : null}

      {engine.blocked ? (
        <button
          type="button"
          className="audio-blocked"
          onClick={onResumeBlocked}
        >
          <SpeakerIcon size={16} />
          <span>
            O navegador bloqueou o som. Clique aqui para liberar o áudio.
          </span>
        </button>
      ) : null}

      <section className="audio-scene" aria-label="Trilha desta cena">
        <div className="audio-scene-head">
          <span className="eyebrow">CENA · {sceneName}</span>
        </div>

        {currentTrack ? (
          <div className="audio-player-card">
            <div className="audio-now-playing">
              <MusicIcon size={18} />
              <div className="audio-now-playing-copy">
                <strong>{currentTrack.name}</strong>
                <small>{statusText}</small>
              </div>
              <div className="audio-now-playing-actions">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={engine.soundtrackPlaying ? "Pausar" : "Retomar"}
                  disabled={unavailable.has(currentTrack.id)}
                  onClick={onTogglePlayback}
                >
                  {engine.soundtrackPlaying ? (
                    <PauseIcon size={15} />
                  ) : (
                    <PlayIcon size={15} />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Remover trilha desta cena"
                  onClick={() => onPatchSceneAudio({ trackId: null })}
                >
                  <StopIcon size={15} />
                </Button>
              </div>
            </div>

            {!unavailable.has(currentTrack.id) ? (
              <div className="audio-seek">
                <span className="audio-seek-time">
                  {formatTime(seekPosition)}
                </span>
                <Slider
                  aria-label={`Progresso de ${currentTrack.name}`}
                  value={seekPosition}
                  min={0}
                  max={seekDuration > 0 ? seekDuration : 1}
                  step={0.5}
                  disabled={seekDuration <= 0}
                  onValueChange={(value) => {
                    setSeekPreview(
                      typeof value === "number" ? value : value[0],
                    );
                  }}
                  onValueCommitted={(value) => {
                    const next = typeof value === "number" ? value : value[0];
                    onSeekSoundtrack(next);
                    setSeekPreview(null);
                  }}
                />
                <span className="audio-seek-time">
                  {seekDuration > 0 ? formatTime(seekDuration) : "--:--"}
                </span>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="audio-scene-empty">
            Nenhuma trilha nesta cena. Escolha uma faixa de música abaixo.
          </p>
        )}

        <div className="audio-inline-volume">
          <SpeakerIcon size={13} />
          <span>Volume da cena</span>
          <Slider
            aria-label="Volume da trilha desta cena"
            value={Math.round(sceneAudio.volume * 100)}
            min={0}
            max={100}
            step={1}
            onValueChange={(value) =>
              onPatchSceneAudio({
                volume: (typeof value === "number" ? value : value[0]) / 100,
              })
            }
          />
          <output>{percent(sceneAudio.volume)}</output>
        </div>

        <div className="audio-queue">
          <button
            type="button"
            className="audio-queue-head"
            aria-expanded={showQueue}
            onClick={() => setShowQueue((current) => !current)}
          >
            <QueueIcon size={13} />
            <span>Fila da cena</span>
            <span className="audio-queue-count">
              {playlistTracks.length === 0
                ? "vazia"
                : `${playlistTracks.length} ${playlistTracks.length === 1 ? "faixa" : "faixas"}`}
            </span>
            <ChevronIcon
              size={13}
              className={showQueue ? "audio-chevron is-open" : "audio-chevron"}
            />
          </button>

          {!showQueue ? null : playlistTracks.length === 0 ? (
            <p className="audio-queue-empty">
              Nenhuma música na fila. Use o ícone de fila ao lado de uma música
              abaixo para elas se revezarem sozinhas nesta cena.
            </p>
          ) : (
            <>
              <ul className="audio-queue-list">
                {playlistTracks.map((track, index) => (
                  <li
                    key={track.id}
                    className={`audio-queue-item${
                      track.id === sceneAudio.trackId ? " is-active" : ""
                    }`}
                  >
                    <span className="audio-queue-item-name">{track.name}</span>
                    <div className="audio-queue-item-actions">
                      <button
                        type="button"
                        aria-label={`Mover ${track.name} para cima na fila`}
                        disabled={index === 0}
                        onClick={() => onReorderPlaylist(track.id, "up")}
                      >
                        <ArrowUpIcon size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Mover ${track.name} para baixo na fila`}
                        disabled={index === playlistTracks.length - 1}
                        onClick={() => onReorderPlaylist(track.id, "down")}
                      >
                        <ArrowDownIcon size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${track.name} da fila`}
                        onClick={() => onRemoveFromPlaylist(track.id)}
                      >
                        <CloseIcon size={12} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="audio-queue-controls">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="secondary-button"
                  onClick={onPlayPlaylist}
                >
                  <PlayIcon size={13} />
                  <span>Tocar fila</span>
                </Button>
                <button
                  type="button"
                  className={`audio-shuffle-toggle${
                    sceneAudio.shuffle ? " is-active" : ""
                  }`}
                  aria-pressed={sceneAudio.shuffle}
                  aria-label="Tocar fila em ordem aleatória"
                  onClick={onToggleShuffle}
                >
                  <ShuffleIcon size={14} />
                  <span>Aleatório</span>
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <ToggleGroup
        className="library-view-switch"
        aria-label="Tipo de áudio"
        value={[tab]}
        onValueChange={(value) => {
          if (value[0] === "music" || value[0] === "sfx") {
            setTab(value[0]);
            setEditingId(null);
          }
        }}
        variant="outline"
        spacing={0}
      >
        <ToggleGroupItem value="music">Músicas</ToggleGroupItem>
        <ToggleGroupItem value="sfx">Efeitos</ToggleGroupItem>
      </ToggleGroup>

      <div className="audio-add">
        <div className="audio-add-row">
          <Button
            type="button"
            variant="outline"
            className="secondary-button"
            onClick={() => onImportFiles(tab)}
          >
            <UploadIcon size={16} />
            <span>Adicionar arquivos</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Adicionar por endereço"
            aria-pressed={showUrl}
            className={showUrl ? "is-active" : undefined}
            onClick={() => setShowUrl((current) => !current)}
          >
            <LinkIcon size={15} />
          </Button>
        </div>
        {showUrl ? (
          <div className="audio-url-row">
            <Input
              className="control"
              type="url"
              value={urlDraft}
              placeholder="https://exemplo.com/musica.mp3"
              autoComplete="off"
              autoFocus
              onChange={(event) => setUrlDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  submitUrl();
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Adicionar áudio por endereço"
              disabled={urlDraft.trim().length === 0}
              onClick={submitUrl}
            >
              <PlusIcon size={16} />
            </Button>
          </div>
        ) : null}
      </div>

      <ScrollArea className="library-scroll">
        {items.length === 0 ? (
          <div className="library-empty" role="status">
            <MusicIcon size={25} />
            <strong>
              {tab === "music"
                ? "Nenhuma música na biblioteca"
                : "Nenhum efeito sonoro"}
            </strong>
            <span>
              {tab === "music"
                ? "Adicione faixas e atribua uma a cada cena."
                : "Adicione sons para disparar durante a sessão."}
            </span>
          </div>
        ) : (
          <ul className="audio-list">
            {items.map((item) => {
              const isCurrentTrack =
                tab === "music" && item.id === sceneAudio.trackId;
              const isSounding = activeEffects.has(item.id);
              const isMissing = unavailable.has(item.id);
              const isEditing = editingId === item.id;
              const isQueued = tab === "music" && queuedIds.has(item.id);

              return (
                <li
                  key={item.id}
                  className={`audio-item${isCurrentTrack ? " is-current" : ""}${
                    isMissing ? " is-missing" : ""
                  }`}
                  data-audio-id={item.id}
                >
                  <div className="audio-item-row">
                    <button
                      type="button"
                      className={`audio-item-name${
                        (tab === "music" && isCurrentTrack) || isSounding
                          ? " is-active"
                          : ""
                      }`}
                      aria-pressed={
                        (tab === "music" && isCurrentTrack) || isSounding
                      }
                      aria-label={
                        tab === "music"
                          ? isCurrentTrack
                            ? `Parar ${item.name}`
                            : `Tocar ${item.name} nesta cena`
                          : isSounding
                            ? `Parar ${item.name}`
                            : `Disparar ${item.name}`
                      }
                      onClick={() => {
                        if (tab === "music") {
                          onPatchSceneAudio({
                            trackId: isCurrentTrack ? null : item.id,
                          });
                          return;
                        }
                        if (isSounding) onStopEffect(item.id);
                        else onPlayEffect(item.id);
                      }}
                    >
                      <span className="audio-item-text">
                        <strong>{item.name}</strong>
                        <small>
                          {isMissing
                            ? "Arquivo indisponível"
                            : item.url !== null
                              ? "Endereço externo"
                              : "Arquivo local"}
                        </small>
                      </span>
                    </button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar ${item.name}`}
                      aria-expanded={isEditing}
                      className={`audio-item-edit${isEditing ? " is-active" : ""}`}
                      onClick={() => setEditingId(isEditing ? null : item.id)}
                    >
                      <PencilIcon size={13} />
                    </Button>

                    {tab === "music" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={
                          isQueued
                            ? `Remover ${item.name} da fila da cena`
                            : `Adicionar ${item.name} à fila da cena`
                        }
                        aria-pressed={isQueued}
                        className={`audio-queue-toggle${
                          isQueued ? " is-active" : ""
                        }`}
                        onClick={() =>
                          isQueued
                            ? onRemoveFromPlaylist(item.id)
                            : onAddToPlaylist(item.id)
                        }
                      >
                        <QueueIcon size={14} />
                      </Button>
                    ) : null}

                    {item.url !== null ? (
                      <span className="audio-item-badge" aria-hidden="true">
                        <LinkIcon size={13} />
                      </span>
                    ) : null}

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Excluir ${item.name}`}
                      className="audio-item-delete"
                      onClick={() => onDeleteItem(item.id)}
                    >
                      <TrashIcon size={14} />
                    </Button>
                  </div>

                  {isEditing ? (
                    <div className="audio-item-editor">
                      <Label className="field">
                        <span>Nome</span>
                        <Input
                          value={item.name}
                          maxLength={60}
                          onChange={(event) =>
                            onPatchItem(item.id, { name: event.target.value })
                          }
                        />
                      </Label>

                      <Label className="range-field">
                        <span>
                          <b>Volume da faixa</b>
                          <output>{percent(item.volume)}</output>
                        </span>
                        <Slider
                          aria-label={`Volume de ${item.name}`}
                          value={Math.round(item.volume * 100)}
                          min={0}
                          max={100}
                          step={1}
                          onValueChange={(value) =>
                            onPatchItem(item.id, {
                              volume:
                                (typeof value === "number" ? value : value[0]) /
                                100,
                            })
                          }
                        />
                      </Label>

                      <div className="library-toggle toggle-row">
                        <span>
                          <strong>Repetir em laço</strong>
                          <small>
                            {tab === "music"
                              ? "Recomeça quando a faixa termina."
                              : "Mantém o som até você parar."}
                          </small>
                        </span>
                        <Switch
                          checked={item.loop}
                          onCheckedChange={(loop) =>
                            onPatchItem(item.id, { loop })
                          }
                          aria-label={`Repetir ${item.name} em laço`}
                        />
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>
    </aside>
  );
}
