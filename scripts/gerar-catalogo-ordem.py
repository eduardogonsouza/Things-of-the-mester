import json, io, os, re, sys, unicodedata

SRC = sys.argv[1]
OUT = sys.argv[2]

SKILLS = [
    ("acrobacia", "Acrobacia"), ("adestramento", "Adestramento"), ("artes", "Artes"),
    ("atletismo", "Atletismo"), ("atualidades", "Atualidades"), ("ciencias", "Ciências"),
    ("crime", "Crime"), ("diplomacia", "Diplomacia"), ("enganacao", "Enganação"),
    ("fortitude", "Fortitude"), ("furtividade", "Furtividade"), ("iniciativa", "Iniciativa"),
    ("intimidacao", "Intimidação"), ("intuicao", "Intuição"), ("investigacao", "Investigação"),
    ("luta", "Luta"), ("medicina", "Medicina"), ("ocultismo", "Ocultismo"),
    ("percepcao", "Percepção"), ("pilotagem", "Pilotagem"), ("pontaria", "Pontaria"),
    ("profissao", "Profissão"), ("reflexos", "Reflexos"), ("religiao", "Religião"),
    ("sobrevivencia", "Sobrevivência"), ("tatica", "Tática"), ("tecnologia", "Tecnologia"),
    ("vontade", "Vontade"),
]

COPY = {
    "combatente": {
        "tagline": "Treinado para lutar com todo tipo de armas, e com a força e a coragem para encarar os perigos de frente.",
        "paragraphs": [
            "É o tipo de agente que prefere abordagens mais diretas e costuma atirar primeiro e perguntar depois.",
            "Do mercenário especialista em armas de fogo até o perito em espadas, combatentes apresentam uma gama enorme de habilidades e técnicas especiais que aprimoram sua eficiência no campo de batalha.",
        ],
    },
    "especialista": {
        "tagline": "Um agente que confia mais em esperteza do que em força bruta.",
        "paragraphs": [
            "Vale-se de conhecimento técnico, raciocínio rápido ou mesmo lábia para resolver mistérios e enfrentar o paranormal.",
            "O que une todos os especialistas é sua incrível capacidade de aprender e improvisar usando o que estiver à mão.",
        ],
    },
    "ocultista": {
        "tagline": "O Outro Lado é misterioso, perigoso e, de certa forma, cativante.",
        "paragraphs": [
            "Muitos estudiosos das entidades se perdem em seus reinos obscuros em busca de poder, mas existem aqueles que visam compreender e dominar os mistérios paranormais para combater o próprio Outro Lado.",
            "Ao contrário da crendice popular, ocultistas não são intrinsecamente malignos: para a Ordem, o Paranormal é uma força que depende da intenção de quem a usa.",
        ],
    },
    "mundano": {
        "tagline": "Uma pessoa comum, ainda sem treinamento da Ordem.",
        "paragraphs": [
            "Alguém que ainda não passou pelo treinamento da Ordem e talvez nem saiba no que está se metendo.",
            "Um mundano pode escolher uma classe mais tarde, quando o personagem for iniciado de verdade.",
        ],
    },
    "sobrevivente": {
        "tagline": "Gente comum apanhada pelo horror, que evolui por estágios em vez de NEX.",
        "paragraphs": [
            "Não é um agente treinado: é quem estava no lugar errado e precisa aguentar mais uma noite.",
            "A progressão acontece por estágios de experiência, e os ganhos por estágio não somam o atributo de novo.",
        ],
    },
}

ATTR = {"VIG": "vig", "PRE": "pre", "FOR": "for", "AGI": "agi", "INT": "int", None: None}


def fold(text):
    stripped = unicodedata.normalize("NFKD", text)
    stripped = "".join(c for c in stripped if not unicodedata.combining(c))
    return stripped.lower().strip()


BY_LABEL = {fold(label): key for key, label in SKILLS}


def skill_key(name):
    base = re.sub(r"\s*\(.*?\)\s*$", "", name).strip()
    key = BY_LABEL.get(fold(base))
    if key is None:
        raise SystemExit("pericia desconhecida: %r" % name)
    return key


def load(name):
    with io.open(os.path.join(SRC, name), encoding="utf-8") as handle:
        return json.load(handle)


def slug(value):
    return str(value).replace("_", "-")


def rules_of(record):
    value = record.get("regras")
    if isinstance(value, list):
        return [str(entry) for entry in value if str(entry).strip()]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


def text_of(record, *names):
    for name in names:
        value = record.get(name)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def described(record, *names):
    direct = text_of(record, *names)
    if direct:
        return direct, rules_of(record)
    rules = rules_of(record)
    return (" ".join(rules) if rules else ""), rules


def extras(record, used):
    leftover = {k: v for k, v in record.items() if k not in used and v not in (None, "", [], {})}
    return leftover


def vital(entry):
    if not isinstance(entry, dict):
        return None
    return {
        "base": entry.get("inicial_base") or 0,
        "perNex": entry.get("ganho_base") or 0,
        "attribute": ATTR[entry.get("atributo")],
        "attributeInGain": bool(entry.get("atributo_no_ganho")),
    }


def free_formula(text):
    if not text:
        return {"base": 0, "usesIntellect": False}
    match = re.match(r"^\s*(\d+)\s*\+\s*INT\s*$", text, re.I)
    if match:
        return {"base": int(match.group(1)), "usesIntellect": True}
    if re.match(r"^\s*\d+\s*$", text):
        return {"base": int(text.strip()), "usesIntellect": False}
    raise SystemExit("formula de pericias nao reconhecida: %r" % text)


def ability(record):
    description, rules = described(record, "descricao", "efeito")
    entry = {"name": record.get("nome") or "", "description": description, "rules": rules}
    if record.get("nex_percentual") is not None:
        entry["nex"] = record["nex_percentual"]
    if record.get("estagio") is not None:
        entry["stage"] = record["estagio"]
    leftover = extras(record, {"nome", "descricao", "efeito", "regras", "nex_percentual", "estagio"})
    if leftover:
        entry["extra"] = leftover
    return entry


origins_raw = load("01_origens.json")
classes_raw = load("02_classes.json")
powers_raw = load("03_poderes_de_classe_e_gerais.json")
trails_raw = load("04_trilhas.json")
patentes_raw = load("05_patentes.json")
resources_raw = load("06_recursos_pv_pe_san_pd.json")
progression_raw = load("07_progressao_por_nex_e_estagio.json")
experience_raw = load("08_nex_experiencia_e_alteracoes.json")
modifiers_raw = load("09_modificadores_e_excecoes.json")

ROWS = []


def row(kind, key, name, source, data):
    ROWS.append((kind, key, name, source, data))


for entry in origins_raw["origens"]:
    hab = entry.get("habilidade") or {}
    origin_id = slug(entry["id"])
    power_id = "origem-%s" % origin_id

    grants = [
        {"kind": "skill-trained", "skill": skill_key(n)}
        for n in entry.get("pericias_treinadas") or []
    ]
    choice = entry.get("escolha_pericias")
    if isinstance(choice, dict) and choice.get("quantidade"):
        grants.append({
            "kind": "skill-choice",
            "from": [skill_key(n) for n in (choice.get("opcoes") or [])],
            "count": int(choice["quantidade"]),
        })
    if hab.get("nome"):
        grants.append({"kind": "power", "powerId": power_id})

    source = (entry.get("fonte") or {}).get("livro_id") or "desconhecida"

    row("origin", origin_id, entry["nome"], source, {
        "description": text_of(entry, "descricao"),
        "grants": grants,
        "extra": extras(entry, {"id", "nome", "descricao", "pericias_treinadas",
                                "escolha_pericias", "habilidade"}),
    })

    if hab.get("nome"):
        description, rules = described(hab, "descricao")
        row("power", power_id, hab["nome"], source, {
            "classId": None,
            "kind": "origem",
            "description": description,
            "rules": rules,
            "prerequisites": "",
            "repeatable": False,
            "extra": extras(hab, {"nome", "descricao", "regras"}),
        })

for entry in classes_raw["classes"]:
    pericias = entry.get("pericias") or {}
    free = free_formula(pericias.get("livres_formula"))
    copy = COPY.get(entry["id"], {})

    row("class", slug(entry["id"]), entry["nome"], "base", {
        "tagline": copy.get("tagline", ""),
        "paragraphs": copy.get("paragraphs", []),
        "progression": {"nex": "nex", "estagio": "stage"}.get(
            entry.get("progressao_tipo"), "none"
        ),
        "pv": vital(entry.get("pv")),
        "pe": vital(entry.get("pe")),
        "san": vital(entry.get("san")),
        "pd": vital(entry.get("pd_opcional")),
        "skills": {
            "trained": [skill_key(n) for n in pericias.get("fixas") or []],
            "choices": [
                {"from": [skill_key(n) for n in c["opcoes"]], "count": int(c["quantidade"])}
                for c in pericias.get("escolhas_obrigatorias") or []
            ],
            "freeBase": free["base"],
            "freeUsesIntellect": free["usesIntellect"],
        },
        "proficiencies": entry.get("proficiencias") or [],
        "abilities": [ability(a) for a in entry.get("habilidades") or []],
        "nexTable": entry.get("progressao") or [],
        "startingAttributes": entry.get("atributos_criacao"),
        "equipment": text_of(entry, "equipamento"),
        "transition": entry.get("transicao"),
        "pdNote": text_of(entry, "pd_observacao"),
        "stage": {
            "initial": entry.get("estagio_inicial"),
            "max": entry.get("estagio_maximo"),
            "experienceLevel": entry.get("nivel_experiencia"),
            "effortLimit": entry.get("limite_pe_fixo"),
        } if entry.get("estagio_inicial") is not None else None,
        "extra": extras(entry, {"id", "nome", "pericias", "proficiencias", "habilidades",
                                "pv", "pe", "san", "pd_opcional", "progressao_tipo",
                                "progressao", "atributos_criacao", "equipamento",
                                "transicao", "pd_observacao", "estagio_inicial",
                                "estagio_maximo", "nivel_experiencia", "limite_pe_fixo"}),
    })

for entry in powers_raw["poderes"]:
    description, rules = described(entry, "descricao")
    row("power", slug(entry["id"]), entry["nome"], "base", {
        "classId": entry.get("classe_id"),
        "kind": entry.get("tipo") or "poder",
        "description": description,
        "rules": rules,
        "prerequisites": text_of(entry, "pre_requisitos_texto"),
        "repeatable": bool(entry.get("repetivel")),
        "referencePowerId": slug(entry["referencia_poder_id"]) if entry.get("referencia_poder_id") else None,
        "extra": extras(entry, {"id", "nome", "classe_id", "tipo", "descricao", "regras",
                                "pre_requisitos_texto", "repetivel", "referencia_poder_id"}),
    })

for entry in trails_raw["trilhas"]:
    row("trail", slug(entry["id"]), entry["nome"], "base", {
        "classId": entry.get("classe_id"),
        "description": text_of(entry, "descricao_e_requisitos"),
        "requirements": text_of(entry, "requisitos_e_particularidades"),
        "abilities": [ability(a) for a in entry.get("habilidades") or []],
        "extra": extras(entry, {"id", "nome", "classe_id", "descricao_e_requisitos",
                                "requisitos_e_particularidades", "habilidades"}),
    })

padrao = patentes_raw["padrao"]
for entry in padrao["patentes"]:
    row("patente", slug(entry["id"]), entry["nome"], "base", {
        "order": entry["ordem"],
        "minPrestige": entry["prestigio_minimo"],
        "creditLimit": entry["limite_credito"],
        "itemLimits": entry["limite_itens"],
        "extra": extras(entry, {"id", "nome", "ordem", "prestigio_minimo",
                                "limite_credito", "limite_itens"}),
    })

seen = set()
nex_levels = []
for entry in progression_raw["por_nex"]:
    nex = entry["nex_percentual"]
    if nex in seen:
        continue
    seen.add(nex)
    nex_levels.append(entry)

for entry in sorted(nex_levels, key=lambda e: e["nex_percentual"]):
    nex = entry["nex_percentual"]
    row("nex", "nex-%d" % nex, "%d%%" % nex, "base", {
        "nex": nex,
        "level": entry.get("nivel_equivalente") or 0,
        "effortLimit": entry.get("limite_pe_ou_pd_base") or 0,
    })

row("rules", "patentes", "Patentes e prestígio", "base", {
    "rules": padrao.get("regras") or [],
    "prestigePerMission": padrao.get("prestigio_por_missao") or [],
    "credit": padrao.get("credito") or {},
    "optionalRankProgression": patentes_raw.get("evolucao_por_patentes_opcional"),
})
row("rules", "origens", "Regras gerais de origem", "base",
    {"rules": origins_raw.get("regras_gerais") or [],
     "sources": origins_raw.get("fontes_regras")})
row("rules", "classes", "Notas de classe", "base",
    {"note": classes_raw.get("nota_subclasses") or ""})
row("rules", "recursos", "PV, PE, Sanidade e PD", "base", resources_raw)
row("rules", "progressao", "Progressão por NEX e estágio", "base", {
    "premises": progression_raw.get("premissas") or [],
    "byNex": progression_raw.get("por_nex") or [],
    "byStage": progression_raw.get("sobrevivente_por_estagio") or [],
    "mundane": progression_raw.get("mundano") or [],
})
row("rules", "experiencia", "NEX, experiência e alterações", "base", experience_raw)
row("rules", "modificadores", "Modificadores e exceções", "base", modifiers_raw)


def quote(text):
    return "'" + text.replace("'", "''") + "'"


NL = chr(10)
lines = [
    "  (%s, %s, %s, %s, %s::jsonb)" % (
        quote(kind), quote(key), quote(name), quote(source),
        quote(json.dumps(data, ensure_ascii=False, sort_keys=True)),
    )
    for kind, key, name, source, data in ROWS
]

sql = (
    "delete from public.catalog_entries where owner_id is null and campaign_id is null;" + NL
    + NL
    + "insert into public.catalog_entries (kind, slug, name, source, data)" + NL
    + "values" + NL
    + ("," + NL).join(lines) + NL
    + "on conflict (kind, slug) where owner_id is null and campaign_id is null" + NL
    + "do update set name = excluded.name, source = excluded.source, data = excluded.data;" + NL
)

with io.open(OUT, "w", encoding="utf-8", newline=NL) as handle:
    handle.write(sql)

import collections
print("linhas:", len(ROWS), dict(collections.Counter(r[0] for r in ROWS)))
