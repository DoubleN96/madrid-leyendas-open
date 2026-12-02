"""Capítulos 3-9, epílogo y Lola: lo que hace jugable el guion (quién pone cada bandera), mecánicas de jefe,
tiendas por tramo y NPC de las zonas nuevas. Se ejecuta después de build_guion.py y extras.py."""
import json, sys
p = sys.argv[1]; d = json.load(open(p))
F = lambda f: {"flag": f}
K = lambda k: {"keyItem": k}
ALL = lambda *c: {"all": list(c)}
L = lambda cast, text: {"cast": cast, "text": text}
N = lambda cast, name, zone, lines, **kw: dict(cast=cast, name=name, zone=zone, lines=lines, **kw)
npcs, Q, H = d["npcs"], d["quests"], d["heroes"]

# ---------- Lola: compañero de viaje desde la carretera del cap. 4 ----------
H["lola"] = {"name": "Lola", "cls": "Programador", "join": F("ch4:lola"), "signature": "bugcito", "skills": []}
H["nico"]["skills"] = [[l if k != "cuentas_claras" else 18, k] for l, k in H["nico"]["skills"]]

# ---------- tiendas: consumibles según el tramo (el equipo lo añade story.js por zona) ----------
SHOP = {
 "tetuan": ["bocata", "tortilla", "manzanilla"], "chamberi": ["bocata", "tortilla", "manzanilla", "horchata"],
 "lavapies": ["bocata", "tortilla", "horchata", "botiquin", "cafe"], "penafria": ["tortilla", "horchata", "botiquin", "cafe"],
 "sol": ["tortilla", "horchata", "botiquin", "cafe", "tupper"], "salamanca": ["tortilla", "horchata", "botiquin", "cafe", "tupper"],
 "torrevieja": ["tortilla", "horchata", "botiquin", "cafe", "tupper"], "bali": ["tortilla", "horchata", "botiquin", "cafe", "tupper", "cana_infinita"],
}
for k, n in npcs.items():
    if n.get("role") == "shop": n["shop"] = SHOP.get(n["zone"], ["bocata", "tortilla"])
for k, t in {"quiosco_tetuan": "Bocatas, pinchos y el periódico de ayer, que sale más barato y dice lo mismo.",
             "quiosco_chamberi": "Tengo horchata fresquita. Cara, sí. Pero Chamberí es Chamberí.",
             "quiosco_lav": "Pilas para el altavoz, café y bocatas. Lo básico para una revolución.",
             "quiosco_tv": "Horchata, tupper y crema solar. La crema, de verdad, que aquí el sol no perdona.",
             "quiosco_bali": "Nasi goreng, café and sunscreen. Precio de amigo. Amigo de verdad, no como el de Rufo."}.items():
    npcs[k]["lines"] = [t]

# ---------- cap. 1: Don Anselmo da por pagado el alquiler (antes GUION_PATCH en story.js) ----------
npcs["casero_calle"]["setFlagIf"] = {"when": F("boss:rata_reina"), "flag": "ch1:casero_pagado",
    "lines": ["¿Liquidez? *mira el decreto original de la Rata Reina* …Esto es papel mojado. Pagado. Pasa.", "Una menos. Quedan cinco."]}

# ---------- cap. 3: los tres instrumentos los tienen tres Reclutas ----------
def recluta(cast, name, lines, party, win, after):
    return N(cast, name, "lavapies", lines, trainer={"party": party, "win": win}, after=after)
npcs["recluta_guitarra"] = recluta("decreto", "RECLUTA CON GUITARRA", ["DECRETO Nº 3: esta guitarra queda requisada por exceso de acordes.", "¿La quieres? Gánamela. Pero en silencio."],
    [["mimo", 18], ["vapin", 18]], ["Toma la guitarra. Desafina, que lo sepas."], ["Me mandaron a vigilar el silencio. Se oye todo, oye."])
npcs["recluta_altavoz"] = recluta("decreto", "RECLUTA CON ALTAVOZ", ["Este altavoz hace pum-pum. El decreto dice que pum-pum no.", "Lo tengo apagado. Bueno, casi."],
    [["camionete", 18], ["ratonbar", 18]], ["Llévatelo. Me estaba dando ganas de bailar y eso no puede ser."], ["¿Eso que suena es Vera? Pues… no está mal."])
npcs["recluta_trompeta"] = recluta("decreto", "RECLUTA CON TROMPETA", ["Trompeta de charanga: requisada en la Nave de Saúl.", "Sopla y te multo. No soples y también."],
    [["charquito", 19], ["climatin", 19]], ["La trompeta, para la charanga. Yo me voy a pensar en mi vida."], ["Me han dicho que en los pueblos la charanga es sagrada. Lo apunto."])
Q["q_instrumentos"]["steps"] = [{"id": "guitarra", "text": "Guitarra de Beni (Malasaña)", "done": F("beat:recluta_guitarra")},
    {"id": "altavoz", "text": "Altavoz de Vera (Lavapiés)", "done": F("beat:recluta_altavoz")},
    {"id": "trompeta", "text": "Trompeta de la charanga (junto a la Nave de Saúl)", "done": F("beat:recluta_trompeta")}]
for i in (1, 2, 3):
    npcs[f"barril_{i}"] = N("decreto", "RECLUTA CON BARRIL", "sala_sotano", ["Este barril es de la Nave de Saúl. Era. Ahora es del decreto."],
        countOnce={"c": "barriles", "label": "Barriles de Saúl", "lines": ["Vale, vale, llévate el barril. Pesa más que el decreto."]}, after=["Sin barril. Sin música. Sin plan."])

# ---------- cap. 4: carretera, Valdecaldera, Escuelas ----------
npcs["bodeguero"] = N("abuelo", "BODEGUERO DEL MERCADO", "tetuan", ["La última botella de orujo Legendario del mercado. Me la guardaba para un patriarca de pueblo.",
    "¿Vais al norte con la furgo? Lleváosla. Allí sin orujo no se entra."], showIf="veh:furgo", give={"keyItem": "ron_legendario"},
    after=["Saludad al Patriarca. Decidle que el del mercado no se olvida."])
npcs["conductor_furgo"] = N("camionero", "EL DE LOS COCHES COMPARTIDOS", "carretera", ["La furgo es vuestra. Al norte, Valdecaldera. Al oeste, Salamanca. Al sureste, la costa.",
    "Sin Orujo Legendario el Patriarca no os deja ni aparcar. El bodeguero de Tetuán guarda una botella."], role="hint_next",
    after=["Si veis un coche con el capó abierto, ese es el de Lola. Ya viaja con vosotros, ¿no?"], afterIf=F("ch4:lola"))
npcs["mercadillo"] = N("vecina", "MERCADILLO DE CARRETERA", "carretera", ["Pijamas de invierno, majos. En Valdecaldera por la noche hace un frío que pela.",
    "Os doy uno de muestra. Y un paquete para repartir, que allí nadie se trae."], give={"keyItem": "pijama"}, after=["¿Qué tal el pijama? Es de franela de la buena."])
npcs["material"] = N("camionero", "ALMACÉN MAYORISTA", "carretera", ["¿Material para la sede de la peña? Sacos, ladrillos y una hormigonera que canta.",
    "Llevadlo, que esa obra es famosa: no se acaba nunca."], give={"item": "tortilla", "qty": 2}, after=["Cada noche se deshace, dicen. Yo vendo igual."])
npcs["gasolinero"] = N("vecino", "GASOLINERO", "carretera", ["Desde que todo va con cita previa, aquí solo para la furgo y algún despistado.",
    "Por la noche se oye una charanga hacia el norte. Eso es Valdecaldera, seguro."], role="hint_dungeon",
    after=["Dicen que en un Bazar de esta carretera cobran hasta el aire. Ojo."], afterIf=F("ch5:giro"))
npcs["lola_carretera"] = N("lola", "LOLA", "carretera", ["*junto a un coche con el capó abierto* Oye, ¿vais para el norte? Se me ha muerto el coche en plena carretera.",
    "Soy Lola. Programo y cazo bugs. Arreglar coches no: en mi máquina funcionaba.",
    "¿Una furgo llena de gente rara salvando Madrid? Qué cosa más de película. Me subo."], setFlag="ch4:lola")
d["scenes"]["lola_se_une"] = {"trigger": F("ch4:lola"), "once": True, "lines": [
    L("lola", "Os aviso: hoy vengo con el portátil cargado. Si hay que pelear, peleo. Si hay que empujar la furgo, también."),
    L("beni", "¿Te apuntas así, sin más? ¡Como yo!"),
    L("nico", "Bienvenido. Apúntate en la lista: 1. Nico. 2. Beni… ¿cuántos íbamos ya?"),
    L("lola", "Esto es el tramo épico del viaje. En el capítulo que viene me sale un parche gordo.")], "after": {"setFlags": ["ch4:lola_viaja"]}}
npcs["patriarca"]["after"] = ["Bienvenidos a Valdecaldera. Aquí la caldereta se respeta y la lista se cumple."]
reunion = ["peña_cocinera", "peña_obra", "abuelo_escuela", "vecino_nuevo", "charanga", "leyenda_penafria"]
npcs["peña_lista"]["setFlagIf"] = {"when": ALL(*[F("talk:" + k) for k in reunion]), "flag": "q:peña_reunida",
    "lines": ["1. Nico… 12. El vecino nuevo. ¡Lista cerrada! Ya somos doce para la caldereta.", "Ahora, al colegio viejo: si la obra se deshace, algo hay en el sótano."]}
npcs["peña_lista"]["lines"][0] = "Comida del sábado: caldereta. Hablad con la peña y apuntadlos: 1. Nico. 2. … ¿alguien más?"
for k in reunion:
    npcs[k]["countOnce"] = {"c": "pijamas", "when": K("pijama"), "label": "Pijamas repartidos", "lines": ["¿Un pijama de invierno para mí? Qué detalle, majo."]}
npcs["maestra_fantasma"] = N("abuela", "MAESTRA DE OTRO SIGLO", "escuelas", ["Silencio en clase. La pizarra pone deberes y la obra se borra cada noche.",
    "Lo que borra la obra está abajo, en el sótano. Suma partidas y nunca resta."], after=["Por fin una cuenta que cuadra. Podéis salir al recreo."], afterIf=F("boss:presupuesto"))
npcs["julian_penafria"] = N("julian", "JULIÁN «EL GORRÓN»", "penafria", ["*con la cuchara en la caldereta* Solo pruebo si está de sal. Solo miro."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*le das un bocata* Esto es amistad, Nico. De la buena."]})

# Sol sigue abierto tras el giro (el Comandante se lleva la Baldosa IV)
d["zones"]["sol"]["access"] = {"any": [K("baldosa_4"), F("boss:presupuesto")]}
# ---------- cap. 5: Sol → Palacio (el Acta abre la puerta del Palacio desde Sol) ----------
npcs["anselmo_guardian"]["showIf"] = "boss:coronel_monzon"
npcs["julian_sol"] = N("julian", "JULIÁN «EL GORRÓN»", "sol", ["Sol vallado y yo con hambre. ¿Lleváis algo? Solo miro."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*se come tu bocata en dos bocados* Esto no lo cubre el decreto."]})
npcs["tienda_km0"] = N("quiosquero", "TIENDA DEL KILÓMETRO CERO", "sol", ["Lo mejor de Madrid para la Torre. Caro, porque es Día 1. Pero bueno."],
    showIf="boss:coronel_monzon", role="shop", shop=["tupper", "cafe", "cana_infinita", "horchata", "farola_castiza", "tablet_oro", "cascos_oro", "capa_chulapo", "tapa_alcantarilla", "parpusa"])

# ---------- cap. 6: test teórico y Julián en Salamanca ----------
npcs["tio_autoescuela"]["quiz"] = {"flag": "q:test_ok", "need": 8, "qs": [
    ["Un bicho cruza en ámbar con la cuenta de la cena pendiente. ¿Quién paga?", ["El bicho", "El que organizó", "Se divide entre todos"], 2],
    ["La señal de «Ceda el paso» en la M-30 significa…", ["Nada, es decorativa", "Ceder el paso", "Acelerar con fe"], 1],
    ["Vais cinco y el coche es de cuatro plazas. ¿Qué haces?", ["El quinto, en el maletero", "Dos viajes", "Que Beni vaya andando"], 1],
    ["Distancia de seguridad con un autobús urbano:", ["La de un bocata", "Unos dos segundos", "Pegadito, que corta el aire"], 1],
    ["El GPS dice «gire a la derecha» y la calle es peatonal. Tú:", ["Giras igual", "Buscas otra ruta", "Tocas el claxon"], 1],
    ["¿Cuándo se usan las luces largas?", ["En la Castellana a las tres", "En carretera sin nadie delante", "Para saludar"], 1],
    ["En una rotonda tiene preferencia…", ["El que ya está dentro", "El que más pita", "El que va a la autoescuela"], 0],
    ["¿Se conduce después de tres cañas «pequeñitas»?", ["Sí, eran pequeñitas", "No", "Solo por el carril bus"], 1],
    ["Te para la Guardia Civil. Lo primero:", ["Enseñarle tu hoja de gastos", "Bajar la música y saludar", "Improvisar"], 1],
    ["¿Quién es el ser más mítico de Salamanca?", ["El tío de la autoescuela", "Bruno", "El Conferencias"], 0]],
    "win": ["Aprobado. Raspado, pero aprobado. Ahora quitadle la agenda al General y el carnet es vuestro."],
    "fail": ["Suspenso. Repasad, que el examen no se va a ningún sitio. Yo tampoco."]}
npcs["julian_salamanca"] = N("julian", "JULIÁN «EL GORRÓN»", "salamanca", ["Dicen que aquí los estudiantes cenan de tupper. Vengo de oyente."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*se come el tupper entero* Sobresaliente. Cum laude."]})

# ---------- cap. 7: Torrevieja ----------
npcs["tanis"] = N("tanis", "TANIS", "torrevieja", ["*voz suave* Holaaa. Para entrar en Torrevieja tienes que demostrar que eres duro.", "¡Abrazo de bienvenida!"],
    boss="tanis", trainer={"canLose": True, "win": ["Eres durito. Pasa, pasa."], "lose": ["Ay, perdona, ¿te he apretado mucho? Pasa igual, hombre."]},
    gate=F("beat:tanis"))
npcs["contable_puerto"] = N("becario", "CONTABLE DEL PUERTO", "torrevieja", ["Fermín me ha dejado su libreta de cuentas. Tiene más tachones que números.",
    "¿Me ayudáis a cuadrarla? Si sale, los barcos tienen fondo para zarpar."], quiz={"flag": "q:bote_ok", "need": 3, "qs": [
    ["Dos barcos, 20 personas y 1.000 € de bote. ¿Cuánto pone cada uno?", ["50 €", "46 €", "57,50 €"], 0],
    ["Uno paga el sábado y el límite era el viernes. El 10 % de 50 € es…", ["5 €", "10 €", "Lo que diga Fermín"], 0],
    ["Si Fermín organiza y no se paga a sí mismo, ¿cuántos pagos recibe?", ["20", "19", "10"], 1]],
    "win": ["¡Cuadra al céntimo! Fermín va a llorar de alegría. O a cobrar intereses."], "fail": ["No cuadra. Fermín dice que así no zarpa ni una barca de pedales."]},
    after=["Libreta cerrada. El que no pague antes del viernes, a nado."])
npcs["rufo"]["give"] = {"item": "poliza_dudosa"}
npcs["rufo"]["shop"] = ["preferentes"]
npcs["rufo"]["lines"] = ["Seguro de casco para el barco: el primero, de regalo. Lee la letra pequeña. O no, mejor no.", "Y si queréis rentabilidad, bonos milagro. Rentan muchísimo. Hasta que no."]
Q["sq_seguro"]["steps"] = [{"id": "compra", "text": "Acepta la póliza de Rufo", "done": F("got:rufo")}]
Q["sq_seguro"]["reward"] = {"gold": 300}
npcs["leandro_bar"]["hideIf"] = "nunca"
npcs["julian_tv"] = N("julian", "JULIÁN «EL GORRÓN»", "torrevieja", ["Me he colado en tres paellas del paseo. En ninguna me han preguntado. Me encanta la costa."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*le das un bocata de calamares* ¿De Madrid? Se nota. Gracias, Nico."]})
npcs["marinero_laguna"] = N("vecino", "SALINERO", "laguna", ["La sal cruje bajo los pies. Si cruje mucho, no sigáis por ahí, que hay agua debajo.",
    "El barco del Almirante está al fondo, encallado entre montañas de sal rosa."], after=["La laguna vuelve a ser rosa y no gris. Qué cosas."], afterIf=F("boss:almirante"))

# ---------- cap. 8: Bali ----------
npcs["moto_bali"]["setFlag"] = "veh:moto"
npcs["moto_bali"]["lines"] = ["Moto, cheap cheap. Os la alquilo. Sal antes de que salga el sol y para cada 40 minutos, ok?"]
npcs["guia_buceo"] = N("turista", "GUÍA DE BUCEO", "arrecife", ["¡Lo habéis cruzado! Tortugas, caballitos de mar y ni un decreto.",
    "El acantilado de los monos está arriba. El Coronel se esconde en el templo."], setFlag="boss:arrecife_done", after=["Volved cuando queráis. El arrecife no cobra entrada."])
planos = [("bali", "vecina", "VENDEDORA DE COCOS"), ("bali", "skater", "SURFISTA"), ("bali", "chaval", "NIÑA DEL ARROZAL"),
          ("arrecife", "turista", "BUCEADOR PERDIDO"), ("templo_monos", "abuelo", "MONJE DEL TEMPLO")]
for i, (z, c, nm) in enumerate(planos, 1):
    npcs[f"plano_{i}"] = N(c, nm, z, ["Esto se lo llevó el viento. ¿Es vuestro? Tiene dibujada una villa sin tejado."],
        countOnce={"c": "planos", "label": "Planos de la villa", "lines": ["Tomad el plano. Que la terminen, por favor."]}, after=["Ojalá esa villa tenga tejado algún día."])
npcs["julian_bali"] = N("julian", "JULIÁN «EL GORRÓN»", "bali", ["Al otro lado del mundo y sigo sin nevera propia. El nasi goreng de aquí, de diez."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*se come tu bocata mirando el mar* Esto es vivir, Nico."]})
npcs["julian_lav"] = N("julian", "JULIÁN «EL GORRÓN»", "lavapies", ["En Lavapiés la comida de los demás está riquísima. Solo miro."],
    countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*se come tu bocata* Lo apunto en la cuenta. A tu nombre."]})
npcs["julian"]["countOnce"] = {"c": "rata", "when": F("boss:julian"), "label": "Comidas a Julián", "lines": ["*le das algo de la mochila* Vale… gracias. No se lo digas a nadie."]}
Q["sq_gorron"]["reward"] = {"item": "tupper", "gold": 500}
Q["sq_nave"]["reward"] = {"item": "cana_infinita"}

# ---------- cap. 9: la Torre del Calendario ----------
npcs["julian_torre"] = N("julian", "JULIÁN Y SU FANTASMÍN", "torre", ["*sopla una pompa; de la pompa sale un fantasmita que señala arriba* Os guía él. Yo me quedo con la merienda.",
    "Cada planta es un mes. Arriba del todo, el Día Uno."], countOnce={"c": "rata", "label": "Comidas a Julián", "lines": ["*se come tu último bocata* Para el camino. El mío."]})
npcs["eco_enero"] = N("vecina", "ECO DE ENERO", "torre", ["Propósitos de año nuevo cancelados: gimnasio, idiomas, «este año sí»."], after=["Este año sí. De verdad."], afterIf=F("fin"))
npcs["eco_agosto"] = N("turista", "ECO DE AGOSTO", "torre", ["Vacaciones canceladas por decreto. Las maletas siguen hechas."], after=["¡Nos vamos a la playa!"], afterIf=F("fin"))

# ---------- opcionales: Moncloa, Usera, Retiro y la Cadena de Favores ----------
npcs["ariel_moncloa"] = N("ariel", "ARIEL", "moncloa", ["Ya no reviso decretos. Ahora reviso documentos normales. Tráeme este. Tres veces."],
    showIf="boss:ariel", quest="sq_revision", setFlagIf=[
        {"when": True, "flag": "rev:1", "lines": ["Primera revisión: falta una tilde. Vuelve."]},
        {"when": F("rev:1"), "flag": "rev:2", "lines": ["Segunda: la tilde está, pero me pone nervioso. Vuelve."]},
        {"when": F("rev:2"), "flag": "rev:3", "lines": ["Tercera. …Está bien. Lo he revisado tres veces. Aún no estoy tranquilo, pero está bien."]}],
    after=["Respira. Yo también lo intento."])
npcs["faro_estudiante"] = N("estudiante", "ESTUDIANTE DE MONCLOA", "moncloa", ["Desde el Faro se ve todo Madrid. Hasta las colas de Sol."])
npcs["faro_runner"] = N("runner", "CORREDORA DEL PARQUE", "moncloa", ["El parque del Oeste es mío a las siete. Luego es de los perros."])
npcs["cadena_favores"] = N("estudiante", "CADENA DE FAVORES", "chamberi", ["Somos la Cadena de Favores: das algo, te dan algo mejor. Empieza con este dorsal: a Ivo.",
    "Ocho pasos por todo Madrid y más allá. Al final, un orujo que abre puertas y un pase que abre todas."], quest="sq_cadena",
    setFlagIf={"when": F("cadena:7"), "flag": "cadena:8", "lines": ["¡Ocho de ocho! Aquí tenéis: el Orujo Legendario de la cadena y un Pase VIP."]})
cadena = [("ivo", "¿Un dorsal para el sábado? Toma mis zapatillas viejas. Corren solas."),
          ("saul_nave", "¿Zapatillas? Para mi único finde libre. Toma un barril, que me sobran."),
          ("musico_lav", "¡Un barril! Fiesta en el portal. Os doy este vinilo, que yo ya me lo sé de memoria."),
          ("mei", "Un vinilo de los buenos. A cambio, una carta de piratas legítima. Casi."),
          ("jun", "Esa carta es rarísima. Os doy una entrada dorada para el concierto."),
          ("rufo", "Una entrada dorada… Os doy una póliza. Con letra pequeña, pero póliza."),
          ("elias", "¿Una póliza? Mi madre la querrá. Os doy esto a cambio… precio de amigo, que es el mismo.")]
for i, (k, t) in enumerate(cadena, 1):
    prev = F("talk:cadena_favores") if i == 1 else F(f"cadena:{i-1}")
    sfi = npcs[k].get("setFlagIf", [])
    npcs[k]["setFlagIf"] = (sfi if isinstance(sfi, list) else [sfi]) + [{"when": prev, "flag": f"cadena:{i}", "lines": [t]}]
Q["sq_cadena"]["steps"][2]["text"] = "Barril → Músico callejero"
Q["sq_cadena"]["reward"] = {"keyItem": "ron_legendario", "item": "pase_vip"}
npcs["mei"]["setFlagIf"] = [{"when": True, "flag": "cartas:1", "lines": ["Ronda 1: me das un pirata tuerto, te doy uno con loro. Justo."]},
    {"when": F("cartas:1"), "flag": "cartas:2", "lines": ["Ronda 2: tu capitán por mi grumete. …Vale, no cuela. Capitán por capitán."]},
    {"when": F("cartas:2"), "flag": "cartas:3", "lines": ["Ronda 3: sin trampas. Lo prometo. *se le cae un as de la manga* Eso no cuenta."]}] + npcs["mei"]["setFlagIf"]
npcs["jun"]["quiz"] = {"flag": "taquilla:ok", "need": 2, "qs": [
    ["Las entradas del concierto del sábado 14 salen…", ["El 7 a las 8:00", "El 14 a las 8:00", "El 7 a las 20:00"], 0],
    ["¿A qué hora entras en la cola virtual?", ["A las 7:59", "A las 8:05", "Cuando me acuerde"], 0]],
    "win": ["¡Eso es! Siete días antes, a las ocho en punto. Tenéis madera de Taquilla Imposible."], "fail": ["Tarde. Agotadas. Como siempre. Probad otra vez."]}
npcs["jun_usera"] = N("vecina", "VECINA DE USERA", "usera", ["En Usera se come el mejor dim sum de Madrid. Y la cola, la mejor organizada."], role="joke")
npcs["usera_abuelo"] = N("abuelo", "ABUELO DEL PUENTE", "usera", ["Del otro lado del río está Lavapiés. Antes cruzaba con la bici. Ahora con cita previa."], role="melancholy")
npcs["carrera"] = N("runner", "CORREDOR DEL SÁBADO", "retiro", ["¿Tú vas a correr la carrera del sábado? Con esas zapatillas no llegas ni al Ariel Caído."],
    trainer={"party": [["ardillon", 25], ["gaviota", 25]], "win": ["Me has ganado. Ivo estará contento. O celoso."]}, after=["Revancha el sábado que viene."])

# ---------- epílogo: la verbena final en la sede de la Peña ----------
def verbena(cast, name, *lines): return N(cast, name, "penafria", list(lines), showIf="campeon", hideIf="nunca")
npcs.update({
 "verbena_leandro": verbena("leandro", "LEANDRO", "Prometí una verbena y la hay, socio.", "Socio, el mejor ROI de mi vida es esta peña."),
 "verbena_vera": verbena("vera", "VERA", "¡Pon salsa! …No, espera, que pincho yo. Mi vida, a bailar todos."),
 "verbena_soraya": verbena("soraya", "SORAYA", "Dame un momentito que os explico el rebalanceo de la tarta: más para Leandro, que invierte."),
 "verbena_fermin": verbena("fermin", "FERMÍN", "Cuentas de la fiesta cuadradas al céntimo. El que no pague antes del lunes, un 10 %."),
 "verbena_teo": verbena("teo", "TEO", "La villa estará terminada el finde que viene. Esta vez sí. Palabra de arquitecto."),
 "verbena_beni": verbena("beni", "BENI", "Me han pedido seis bailes. He dicho que sí a los seis. Y a uno que no me pidió nadie."),
 "verbena_julian": verbena("julian", "JULIÁN «EL GORRÓN»", "*con tu trozo de tarta* ¿Esto era tuyo? Solo miro."),
 "verbena_octavio": verbena("octavio", "OCTAVIO", "He alineado los vasos. Y me quedo hasta el final. Sin decreto."),
 "verbena_hugo": verbena("hugo", "HUGO", "Mejor.", "…Ha estado bien."),
 "verbena_lola": verbena("lola", "LOLA", "Esto es el último capítulo de la serie: todos juntos, música y comida.", "Esto va directo al changelog."),
 "verbena_alba": verbena("alba", "ALBA", "He revisado el acta de la verbena. Por una vez, todo en orden."),
 "verbena_peña": verbena("vecina", "LA PEÑA", "La sede está terminada. Casi. Falta pintar una pared, pero eso es tradición."),
 "verbena_casero": N("casero", "DON ANSELMO", "penafria", ["*ding dong* Muy buenas.", "Día 1, campeón."], showIf="campeon", hideIf="nunca", setFlag="fin:epilogo",
    after=["FIN. …Pero el recibo, el día 1, como siempre."]),
})

# ---------- mecánicas de jefe (las interpreta site/rules.js) ----------
MECH = {
 "okupa": {"idleHeal": .1},
 "rata_reina": {"summon": {"every": 4, "sp": "ratilla", "lvl": 8, "max": 4, "text": "¡La Rata Reina chilla y sale otra cría de la alcantarilla!"}},
 "julian": {"fog": 1, "steal": 3},
 "revisor_eterno": {"fine": 1},
 "vecino_silencio": {"sleepWall": .6},
 "presupuesto": {"regenHits": {"hits": 3, "pct": .15, "cancel": "cuentas_claras", "off": 3}},
 "ariel": {"mirror": .5},
 "octavio": {"alinear": 1},
 "elias_madre": {"tax": 50},
 "general_agenda": {"telegraph": {"every": 3, "mult": 2.4, "name": "Reunión de todo el día"}},
 "tanis": {"hug": 2},
 "rodolfo": {"ace": {"every": 3, "mult": 2.6}},
 "almirante": {"interest": .1},
 "coronel_monzon": {"weather": {"every": 2, "list": [{"name": "lluvia de monzón", "type": "CAÑA"}, {"name": "bochorno", "type": "HUMO"},
                                                     {"name": "tormenta eléctrica", "type": "RED"}, {"name": "niebla del templo", "type": "ESPECTRO"}]}},
 "comandante": {"forbid": 1},
 "dia_uno_1": {"cargo": 2},
 "dia_uno_2": {"countdown": 6},
}
for b, m in MECH.items(): d["bosses"][b]["mech"] = m
for b in ("rata_reina", "vecino_silencio", "presupuesto"): d["bosses"][b]["party"][0][0] = b
d["bosses"]["dia_uno_2"]["gimmick"] = "Cuenta atrás 6→1: al llegar a 1 todos pierden sus PM. Improvisar en el turno 1 rompe el ciclo."

# ---------- Charla: Lola y las zonas nuevas ----------
C = d["partyChat"]
for z, (b, a) in {"penafria": ("¿Esto es la caldereta? Yo traigo el portátil y nos entendemos.", "Me apunto a la Peña Los Cucharones. Bueno, me lo pienso. Ya está pensado."),
                  "sol": ("Un palacio lleno de bugs con corbata. Esto lo debuggeo yo.", "Octavio se rindió como villano de peli: con monólogo. Respeto."),
                  "salamanca": ("¿Un test teórico? Pásenme el código fuente del examen y lo apruebo.", "Carnet conseguido. Igual yo manejo mejor el teclado que el volante."),
                  "torrevieja": ("Mar, sol y un casino. Mi lista de pendientes no estaba preparada para esto.", "Le leí la cara a Rodolfo. Años de jugar a las cartas en el recreo."),
                  "bali": ("Bali. Programo en la playa con monos mirando. Productividad cero, vistas diez.", "Villa terminada, casi. Como mi código: en producción, pero con pendientes.")}.items():
    C.setdefault(z, {})["lola"] = {"before": b, "after": a}
C["carretera"] = {"nico": {"before": "Furgo, carretera y una lista nueva. Nunca más organizo nada. Empezando mañana.", "after": "Esta carretera ya me la sé de memoria."},
                  "beni": {"before": "Me he apuntado a conducir. Y a la playlist. Y a pagar la gasolina. Ups.", "after": "He saludado a todas las vacas. Me han dicho que sí."},
                  "lola": {"before": "Kilómetros de trigo y ni un enchufe. Si se me muere el portátil, me muero yo.", "after": "La furgo y yo ya somos un equipo. Le puse nombre."}}
C["torre"] = {"nico": {"before": "Doce plantas de planes cancelados. Vamos a hacerlos todos.", "after": "Ya está. Mañana, una lista nueva. Bueno, pasado."},
              "beni": {"before": "Tengo miedo. Pero si me preguntáis si subo, digo que sí.", "after": "¿Hay fiesta? Me apunto."},
              "hugo": {"before": "Mejor.", "after": "Ha estado bien."},
              "lola": {"before": "Jefe final. Esto es el último episodio. Que no lo corten.", "after": "Temporada completa. Sin bugs. Bueno, casi."},
              "soraya": {"before": "Dame un momentito… no, ya no hay momentitos. ¡Vamos!", "after": "El algoritmo dice cero por ciento de Día Uno. ¡Me encanta!"}}
d["scenes"]["final"]["lines"].insert(-2, L("lola", "Qué capítulo final. Lo dejo en producción tal cual."))
json.dump(d, open(p, "w"), ensure_ascii=False, indent=1); open(p, "a").write("\n")
print("capitulos ok", len(d["npcs"]), "npcs")
