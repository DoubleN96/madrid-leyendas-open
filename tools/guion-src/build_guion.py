import json, sys
F = lambda f: {"flag": f}
K = lambda k: {"keyItem": k}
ALL = lambda *c: {"all": list(c)}
L = lambda cast, text: {"cast": cast, "text": text}

heroes = {
 "nico": {"name":"Nico","cls":"Buscavidas","join":True,"signature":"excelin|farolin|canita","skills":[[1,"improvisar"],[4,"tapita"],[9,"labia"],[14,"imitacion_barrio"],[20,"cuentas_claras"]]},
 "beni": {"name":"Beni","cls":"Portero","join":F("starter"),"signature":"toxitarra","skills":[[1,"placaje"],[5,"abrazo"],[12,"si_a_todo"]]},
 "leandro": {"name":"Leandro","cls":"Inversor","join":F("boss:rata_reina"),"signature":"monedin","skills":[[1,"dividendo"],[3,"ladrillazo"],[6,"liquidez"],[15,"cartera_blindada"]]},
 "soraya": {"name":"Soraya","cls":"Trader","join":F("boss:revisor_eterno"),"signature":"climatin","skills":[[1,"alta_frecuencia"],[4,"rebalanceo"],[10,"sevillanas"]]},
 "vera": {"name":"Vera","cls":"DJ","join":F("boss:vecino_silencio"),"signature":"medusa","skills":[[1,"temazo"],[4,"bajo"],[7,"fiesta"]]},
 "octavio": {"name":"Octavio","cls":"Estratega","guest":True,"join":F("ch5:giro"),"leave":F("boss:general_agenda"),"signature":"mimotirano","skills":[[1,"alinear"],[1,"decreto_inverso"]]},
 "fermin": {"name":"Fermín","cls":"Fisio","join":F("boss:almirante"),"signature":"escamarron","skills":[[1,"masaje"],[1,"llave_fisio"],[8,"libreta_favores"]]},
 "teo": {"name":"Teo","cls":"Arquitecto","join":F("boss:coronel_monzon"),"signature":"murallon","skills":[[1,"muro"],[1,"chapuza_genial"],[6,"villa"]]},
 "hugo": {"name":"Hugo","cls":"Ejecutivo","join":F("ch9:hugo_improvisa"),"signature":"polilla","skills":[[1,"humo"],[1,"informe_impecable"],[1,"mejor"]]},
}
skillsNew = {
 "imitacion_barrio":{"name":"Imitación de Barrio","mp":6,"kind":"special","target":"self","type":"RED","desc":"Copia la mejor habilidad del grupo… y le pone su toque de barrio."},
 "cuentas_claras":{"name":"Cuentas Claras","mp":9,"kind":"special","target":"all","type":"PAPEL","desc":"La dolorosa: reparte el daño recibido entre todos los enemigos."},
 "si_a_todo":{"name":"Sí a todo","mp":5,"kind":"buff","target":"allies","type":"MÚSCULO","desc":"Atrae todos los golpes del turno. No sabe decir que no."},
 "cartera_blindada":{"name":"Cartera blindada","mp":6,"kind":"buff","target":"self","type":"MÚSCULO","desc":"Ataque y defensa arriba. «Cartera blindada, socio. Que vengan los gastos.»"},
 "alta_frecuencia":{"name":"Alta frecuencia","mp":3,"kind":"dmg","target":"one","mult":0.7,"hits":3,"type":"RED","desc":"Tres operaciones en lo que tú parpadeas."},
 "rebalanceo":{"name":"Rebalanceo","mp":5,"kind":"special","target":"all","type":"PAPEL","desc":"Reordena los turnos: tu grupo actúa primero."},
 "sevillanas":{"name":"Sevillanas","mp":7,"kind":"debuff","target":"all","type":"CASTIZO","desc":"Confunde a los enemigos con cuatro palos seguidos."},
 "alinear":{"name":"Alinear","mp":4,"kind":"buff","target":"allies","type":"ESPECTRO","desc":"Todo en su sitio: defensa arriba al grupo."},
 "decreto_inverso":{"name":"Decreto inverso","mp":6,"kind":"debuff","target":"one","type":"ESPECTRO","desc":"Anula la próxima acción del enemigo."},
 "masaje":{"name":"Masaje descontracturante","mp":3,"kind":"heal","target":"ally","power":28,"type":"MÚSCULO","desc":"Cura y quita parálisis."},
 "llave_fisio":{"name":"Llave de fisio","mp":4,"kind":"dmg","target":"one","mult":1.7,"type":"MÚSCULO","desc":"Sabe exactamente dónde duele."},
 "libreta_favores":{"name":"Libreta de favores","mp":8,"kind":"special","target":"all","type":"PAPEL","desc":"Cobra un 10 % de interés: daño según los turnos que el enemigo lleve sin atacar."},
 "muro":{"name":"Muro de carga","mp":4,"kind":"buff","target":"allies","type":"LADRILLO","desc":"Levanta un muro: defensa arriba a todos."},
 "chapuza_genial":{"name":"Chapuza genial","mp":5,"kind":"dmg","target":"one","mult":2.2,"selfDef":-1,"type":"MÚSCULO","desc":"No le deja hacer las cosas bien, y le sale genial."},
 "villa":{"name":"Obra terminada (casi)","mp":10,"kind":"heal","target":"allies","power":35,"type":"LADRILLO","desc":"Cura a todos. Le falta pintar."},
 "humo":{"name":"Cortina de humo","mp":4,"kind":"debuff","target":"all","type":"HUMO","desc":"Baja la precisión de todos los enemigos."},
 "informe_impecable":{"name":"Informe impecable","mp":6,"kind":"special","target":"one","type":"PAPEL","desc":"Analiza al enemigo: el próximo golpe del grupo es crítico."},
 "mejor":{"name":"Visto.","mp":0,"kind":"buff","target":"self","type":"CASTIZO","desc":"Una palabra. Ataque arriba."},
}
keyItems = {k:{"name":v} for k,v in {
 "llave_portal":"Llave del Portal","baldosa_1":"Baldosa I · del Barrio","baldosa_2":"Baldosa II · del Andén","baldosa_3":"Baldosa III · de la Noche",
 "baldosa_4":"Baldosa IV · del Pueblo","baldosa_5":"Baldosa V · del Mar","baldosa_6":"Baldosa VI · de la Isla","bonometro":"Bonometro",
 "ron_legendario":"Orujo Legendario","pijama":"Pijama de invierno","acta":"Acta de Alba","plano_palacio":"Plano del Palacio (revisado 3 veces)",
 "agenda_octavio":"Agenda de Octavio","carnet":"Carnet","llaves_panda_dorado":"Llaves del Panda Dorado","inmobarco":"Barcaza",
 "vuelo":"Vuelo Low-Cost","planos_villa":"Planos de la Villa","recibo_pagado":"Recibo Pagado","baldosa_cero":"Baldosa Cero"}.items()}
vehicles = {
 "metro":{"name":"Bonometro","unlock":K("bonometro"),"travel":"metro","desc":"Viaje rápido entre estaciones visitadas."},
 "furgo":{"name":"La Furgo","unlock":F("veh:furgo"),"travel":"road","desc":"Carretera a provincias. Guarda a los héroes de reserva."},
 "panda_dorado":{"name":"El Panda Dorado","unlock":ALL(K("carnet"),K("llaves_panda_dorado")),"travel":"road_fast","desc":"El coche de Hugo. Viaje rápido entre regiones."},
 "inmobarco":{"name":"Barcaza","unlock":K("inmobarco"),"travel":"sea","desc":"Mar, costa y aeropuerto."},
 "vuelo":{"name":"Vuelo Low-Cost","unlock":K("vuelo"),"travel":"air","desc":"Madrid ⇄ Bali."},
 "moto":{"name":"Moto de alquiler","unlock":F("veh:moto"),"travel":"island","desc":"Solo dentro de Bali. Parada cada 40-50 minutos."},
}
Z = lambda name, ch, kind, access, hint="": {"name":name,"chapter":ch,"kind":kind,"access":access,"mapHint":hint}
zones = {
 "casa": Z("Piso de Calle del Ladrillo 7",0,"town",True,"mapa casa existente"),
 "trastero": Z("Trastero y azotea",0,"dungeon",F("talk:hugo_casa"),"nuevo, 2 plantas"),
 "tetuan": Z("Tetuán · Mercado de Maravillas",1,"town",K("llave_portal"),"reusar tetuan"),
 "cloacas": Z("Cloacas del Canal",1,"dungeon",F("talk:leandro_lonja"),"nuevo, cloaca"),
 "chamberi": Z("Chamberí · Plaza de Olavide",2,"hub",F("ch1:casero_pagado"),"reusar chamberi"),
 "estacion_fantasma": Z("Estación Fantasma de Chamberí",2,"dungeon",F("talk:soraya_banco"),"reusar gym_julian (station)"),
 "lavapies": Z("Malasaña → Lavapiés",3,"town",K("bonometro"),"reusar lavapies"),
 "sala_sotano": Z("Sala del Sótano",3,"dungeon",F("q:instrumentos_done"),"nuevo, interior club"),
 "carretera": Z("Carretera de provincias",4,"field",F("veh:furgo"),"campo abierto"),
 "penafria": Z("Valdecaldera · Peña Los Cucharones",4,"town",ALL(F("veh:furgo"),K("ron_legendario")),"pueblo castellano"),
 "escuelas": Z("El Colegio Viejo",4,"dungeon",F("q:peña_reunida"),"escuela encantada, 3 plantas"),
 "sol": Z("Sol · Gran Vía",5,"town",K("baldosa_4"),"reusar sol"),
 "palacio": Z("Palacio Real ocupado",5,"dungeon",K("acta"),"reusar palacio + gym_octavio (sala del trono)"),
 "salamanca": Z("Salamanca",6,"town",F("ch5:giro"),"ciudad universitaria"),
 "bazar": Z("Bazar Familiar de la carretera",6,"dungeon",F("ch5:giro"),"tienda-mazmorra pequeña"),
 "catacumbas": Z("Catacumbas del Examen",6,"dungeon",F("boss:elias_madre"),"laberinto de preguntas"),
 "torrevieja": Z("Torrevieja",7,"town",ALL(K("carnet"),K("llaves_panda_dorado")),"costa, salinas, casino"),
 "casino": Z("Casino de Torrevieja",7,"town",F("beat:tanis"),"interior"),
 "laguna": Z("Laguna Rosa y Barco Hundido",7,"dungeon",F("boss:rodolfo"),"salinas + barco"),
 "bali": Z("Bali · Aldea de las Villas",8,"town",K("vuelo"),"villas a medio hacer, arrozales"),
 "arrecife": Z("Arrecife del Ciervo",8,"dungeon",F("veh:moto"),"submarino, turnos con aire"),
 "templo_monos": Z("Templo de los Monos",8,"dungeon",F("boss:arrecife_done"),"acantilado"),
 "torre": Z("Torre del Calendario",9,"dungeon",K("baldosa_cero"),"12 plantas, una por mes"),
 "usera": Z("Usera · Puerta de Oriente",2,"town",K("bonometro"),"opcional"),
 "retiro": Z("Parque del Retiro",2,"field",K("bonometro"),"opcional, reusar retiro"),
 "moncloa": Z("Moncloa · Ciudad Universitaria",3,"field",K("bonometro"),"opcional, reusar moncloa"),
 "barrio_salamanca": Z("Barrio de Salamanca",3,"town",K("bonometro"),"opcional, reusar salamanca"),
}
chapters = [
 {"id":"prologo","title":"Día 1","zones":["casa","trastero"],"start":True,"end":"boss:okupa","summary":"Eliges el bicho del piso, Hugo te reta a un combate que se puede perder y la baldosa del portal se agrieta."},
 {"id":"ch1","title":"El Mercado congelado","zones":["tetuan","cloacas"],"start":F("boss:okupa"),"end":"ch1:casero_pagado","summary":"Leandro, la Rata Reina, Baldosa I."},
 {"id":"ch2","title":"Plaza de Olavide","zones":["chamberi","estacion_fantasma"],"start":F("ch1:casero_pagado"),"end":"boss:revisor_eterno","summary":"Soraya; Julián «El Gorrón» y el Revisor Eterno; Baldosa II y Bonometro."},
 {"id":"ch3","title":"Silencio a las diez","zones":["lavapies","sala_sotano"],"start":K("bonometro"),"end":"boss:vecino_silencio","summary":"Vera y Saúl, el Vecino del Silencio, Baldosa III."},
 {"id":"ch4","title":"La Peña Los Cucharones","zones":["carretera","penafria","escuelas"],"start":F("boss:vecino_silencio"),"end":"boss:presupuesto","summary":"La Furgo, el peaje del Patriarca, el Presupuesto Infinito, Baldosa IV."},
 {"id":"ch5","title":"El Orden Perfecto","zones":["sol","palacio"],"start":F("boss:presupuesto"),"end":"ch5:giro","summary":"Acta de Alba; Ariel; Octavio; EL GIRO: el Comandante roba las 4 baldosas y despierta el Día Uno."},
 {"id":"ch6","title":"El Examen Teórico","zones":["salamanca","bazar","catacumbas"],"start":F("ch5:giro"),"end":"boss:general_agenda","summary":"Elías y su Madre, Bruno, el Conferencias, el Tío; General Agenda; Carnet, Panda Dorado, Baldosas I-II."},
 {"id":"ch7","title":"Las Barcazas","zones":["torrevieja","casino","laguna"],"start":F("boss:general_agenda"),"end":"boss:almirante","summary":"Tanis, Rodolfo, Fermín; Almirante Penalización; Barcaza, Baldosas III y V."},
 {"id":"ch8","title":"Monzón y villas","zones":["bali","arrecife","templo_monos"],"start":F("boss:almirante"),"end":"boss:coronel_monzon","summary":"Teo y Mauro; moto; Coronel Monzón; Baldosas IV y VI."},
 {"id":"ch9","title":"La Torre del Calendario","zones":["sol","torre"],"start":F("boss:coronel_monzon"),"end":"boss:dia_uno_2","summary":"Don Anselmo es el Guardián; Baldosa Cero; Hugo se une; Comandante; El Día Uno."},
]
def Q(title, giver, main, steps, reward, ch=None):
    d={"title":title,"giver":giver,"main":main,"steps":[{"id":i,"text":t,"done":c} for i,t,c in steps],"reward":reward}
    if ch is not None: d["chapter"]=ch
    return d
quests = {
 "q_portal": Q("La grieta del portal","anselmo",True,[("baja","Baja al trastero",F("enter:trastero")),("okupa","Echa al Okupa del Trastero",F("boss:okupa"))],{"keyItem":"llave_portal"},0),
 "q_mercado": Q("El Mercado congelado","leandro_lonja",True,[("cloacas","Entra en las Cloacas del Canal",F("enter:cloacas")),("reina","Derrota a la Rata Reina",F("boss:rata_reina")),("casero","Demuestra liquidez a Don Anselmo",F("ch1:casero_pagado"))],{"keyItem":"baldosa_1","join":"leandro"},1),
 "q_olavide": Q("Olavide sin terrazas","soraya_banco",True,[("estacion","Baja a la Estación Fantasma",F("enter:estacion_fantasma")),("rata","Para a Julián",F("boss:julian")),("revisor","Derrota al Revisor Eterno",F("boss:revisor_eterno"))],{"keyItems":["baldosa_2","bonometro"],"join":"soraya"},2),
 "q_instrumentos": Q("Tres instrumentos","vera_portal",True,[("guitarra","Guitarra de Beni (Malasaña)",F("got:guitarra")),("altavoz","Altavoz de Vera (Lavapiés)",F("got:altavoz")),("trompeta","Trompeta de la charanga (Nave de Saúl)",F("got:trompeta"))],{"flag":"q:instrumentos_done"},3),
 "q_noche": Q("Silencio a las diez","saul_nave",True,[("sala","Entra en la Sala del Sótano",F("enter:sala_sotano")),("vecino","Derrota al Vecino del Silencio",F("boss:vecino_silencio"))],{"keyItem":"baldosa_3","join":"vera","flag":"veh:furgo"},3),
 "q_peaje": Q("El peaje del Patriarca","patriarca",True,[("ron","Consigue el Orujo Legendario",K("ron_legendario")),("pijama","Lleva pijama de invierno",K("pijama"))],{"flag":"ch4:peaje"},4),
 "q_peña": Q("La Peña Los Cucharones","peña_lista",True,[("lista","Apunta a 12 en la lista de la comida",F("q:peña_reunida")),("material","Trae el material del almacén",F("got:material")),("escuelas","Derrota al Presupuesto Infinito",F("boss:presupuesto"))],{"keyItem":"baldosa_4"},4),
 "q_palacio": Q("El Orden Perfecto","alba_notaria",True,[("acta","Consigue el Acta de Alba",K("acta")),("ariel","Supera la revisión de Ariel",F("boss:ariel")),("octavio","Enfréntate a Octavio",F("boss:octavio"))],{"flag":"ch5:giro"},5),
 "q_carnet": Q("El examen teórico","tio_autoescuela",True,[("bazar","Libera el Bazar Familiar",F("boss:elias_madre")),("test","Aprueba el test teórico (10 preguntas)",F("q:test_ok")),("agenda","Derrota al General Agenda",F("boss:general_agenda"))],{"keyItems":["carnet","llaves_panda_dorado","baldosa_1","baldosa_2"]},6),
 "q_inmobarcos": Q("Las Barcazas","fermin_puerto",True,[("tanis","Demuéstrale a Tanis que eres duro",F("beat:tanis")),("rodolfo","Gánale la partida a Rodolfo",F("boss:rodolfo")),("cuentas","Cuadra el bote del barco entre 20",F("q:bote_ok")),("almirante","Derrota al Almirante Penalización",F("boss:almirante"))],{"keyItems":["inmobarco","baldosa_3","baldosa_5","vuelo"],"join":"fermin"},7),
 "q_villas": Q("Monzón y villas","mauro_villa",True,[("moto","Alquila la moto",F("veh:moto")),("arrecife","Atraviesa el Arrecife del Ciervo",F("boss:arrecife_done")),("monzon","Derrota al Coronel Monzón",F("boss:coronel_monzon"))],{"keyItems":["baldosa_4","baldosa_6"],"join":"teo"},8),
 "q_torre": Q("La Torre del Calendario","anselmo_guardian",True,[("recibo","Recibe el Recibo Pagado",K("recibo_pagado")),("torre","Sube la Torre",F("enter:torre_12")),("comandante","Derrota al Comandante",F("boss:comandante")),("dia_uno","Derrota al Día Uno",F("boss:dia_uno_2"))],{"flag":"fin"},9),
 "sq_40hab": Q("40 firmas en 10 días","gael",False,[("cuenta","Ayuda o recluta a 40 vecinos o bichos",F("count:vecinos>=40"))],{"item":"llavero_maestro"}),
 "sq_cadena": Q("Cadena de Favores","cadena_favores",False,[(f"t{i}",t,F(f"cadena:{i}")) for i,t in enumerate(["Dorsal de carrera → Ivo","Zapatillas → Saúl","Barril → Vera","Vinilo → Mei","Carta de piratas → Jun","Entrada dorada → Rufo","Póliza → Elías","Orujo Legendario"],1)],{"keyItem":"ron_legendario","item":"pase_vip"}),
 "sq_cartas": Q("Cartas de piratas","mei",False,[("r1","Ronda 1",F("cartas:1")),("r2","Ronda 2",F("cartas:2")),("r3","Ronda 3 sin que te timen",F("cartas:3"))],{"item":"as_manga"}),
 "sq_taquilla": Q("La Taquilla Imposible","jun",False,[("hora","Llega a la taquilla en el ciclo correcto (7 días antes, a las 8:00)",F("taquilla:ok"))],{"item":"abanico_jade"}),
 "sq_carrera": Q("La carrera del sábado","ivo",False,[("gana","Gana la carrera del Retiro",F("beat:carrera"))],{"item":"zapatillas_rotatorias"}),
 "sq_revision": Q("Revisión","ariel_moncloa",False,[("1","Entrega el documento",F("rev:1")),("2","Entrégalo otra vez",F("rev:2")),("3","Y otra",F("rev:3"))],{"item":"gafas_revision"}),
 "sq_nave": Q("Los barriles de Saúl","saul_nave",False,[("barriles","Recupera 3 barriles",F("count:barriles>=3"))],{"item":"caña_infinita"}),
 "sq_seguro": Q("El seguro de Rufo","rufo",False,[("compra","Compra la póliza",F("got:poliza"))],{"item":"poliza_dudosa"}),
 "sq_leyenda": Q("La leyenda del chiringuito","leandro_bar",False,[("escucha","Escucha la historia entera",F("talk:leandro_bar"))],{"title":"El Visionario"}),
 "sq_gorron": Q("Dale de comer al Gorrón","julian",False,[("c","Dale comida a Julián en 7 capítulos",F("count:rata>=7"))],{"recruit":"fantasmin"}),
 "sq_bali_planos": Q("Los planos de la villa","teo_obra",False,[("p","Reúne 5 planos",F("count:planos>=5"))],{"item":"martillo_arquitecto"}),
 "sq_pijama": Q("Pijamas para la peña","patriarca",False,[("p","Reparte 6 pijamas",F("count:pijamas>=6"))],{"item":"pijama_legendario"}),
}
def B(name, zone, lvl, hp, party, gimmick, win, rm=None, phase=None):
    d={"name":name,"zone":zone,"lvl":lvl,"hp":hp,"party":party,"gimmick":gimmick,"onWin":win}
    if rm: d["onWin"]["removeKeyItems"]=rm
    if phase: d["nextPhase"]=phase
    return d
bosses = {
 "okupa": B("Okupa del Trastero","trastero",6,120,[["okupa",6]],"Se cura 10 % si nadie le ataca en un turno: «de aquí no me muevo».",{"setFlags":["boss:okupa"],"keyItems":["llave_portal"]}),
 "rata_reina": B("Rata Reina del Canal","cloacas",11,320,[["ratalcantarilla",11],["ratilla",9],["ratilla",9]],"Invoca crías cada 3 turnos. Dentro tiene el decreto original.",{"setFlags":["boss:rata_reina"],"keyItems":["baldosa_1"]}),
 "julian": B("Julián «El Gorrón»","estacion_fantasma",15,380,[["vapeador",15],["fantasmin",13]],"Niebla de vapor: baja la precisión. Te roba un objeto curativo y se lo come.",{"setFlags":["boss:julian"]},phase="revisor_eterno"),
 "revisor_eterno": B("El Revisor Eterno","estacion_fantasma",16,460,[["farolafantasma",16]],"Multa: aplica veneno al que más daño hizo el turno anterior.",{"setFlags":["boss:revisor_eterno"],"keyItems":["baldosa_2","bonometro"]}),
 "vecino_silencio": B("El Vecino del Silencio","sala_sotano",21,620,[["murallon",21]],"Golpe en la pared: duerme a un héroe. Temazo despierta.",{"setFlags":["boss:vecino_silencio","veh:furgo"],"keyItems":["baldosa_3"]}),
 "presupuesto": B("El Presupuesto Infinito","escuelas",26,900,[["ladrillin",26],["bolsin",24]],"«Partidas nuevas»: se cura un 15 % cada vez que recibe 3 golpes. Cuentas Claras lo anula.",{"setFlags":["boss:presupuesto"],"keyItems":["baldosa_4"]}),
 "ariel": B("Ariel «el Perfeccionista»","palacio",29,700,[["pantallazo",29],["bugcito",27]],"Revisa: repite la acción del turno anterior del grupo contra el grupo.",{"setFlags":["boss:ariel"],"keyItems":["plano_palacio"]}),
 "octavio": B("Octavio, «el Ordenador»","palacio",32,1100,[["mimotirano",32],["mimo",30]],"Alinea: el héroe más rápido pierde un turno de cada dos.",{"setFlags":["boss:octavio"]}),
 "elias_madre": B("Elías y la Madre de Elías","bazar",34,1300,[["monedon",34],["duende",34]],"Combate doble: la Madre te cobra 50 de dinero por cada objeto que uses.",{"setFlags":["boss:elias_madre"]}),
 "general_agenda": B("General Agenda","catacumbas",37,1600,[["general_agenda",37]],"Anuncia sus ataques con 2 turnos de antelación: defiéndete en el turno correcto.",{"setFlags":["boss:general_agenda"],"keyItems":["carnet","llaves_panda_dorado","baldosa_1","baldosa_2"]}),
 "tanis": B("Tanis (amistoso)","torrevieja",38,1200,[["osazo",38],["osito",36]],"Abrazo: inmoviliza a un héroe 1 turno. No hay penalización si pierdes.",{"setFlags":["beat:tanis"]}),
 "rodolfo": B("Rodolfo, el Padrino del Póker","casino",40,1500,[["cuervo",40],["monedon",38]],"As en la manga: cada 3 turnos, golpe crítico seguro. Rebalanceo lo adelanta.",{"setFlags":["boss:rodolfo"]}),
 "almirante": B("Almirante Penalización","laguna",43,2100,[["almirante",43],["medusa",40]],"Interés: su ataque sube un 10 % por cada turno que pase sin recibir daño.",{"setFlags":["boss:almirante"],"keyItems":["inmobarco","baldosa_3","baldosa_5","vuelo"]}),
 "coronel_monzon": B("Coronel Monzón","templo_monos",47,2600,[["coronel_monzon",47],["gaviota",44]],"Cambia el clima cada 2 turnos y su tipo de ataque cambia con él.",{"setFlags":["boss:coronel_monzon"],"keyItems":["baldosa_4","baldosa_6"]}),
 "comandante": B("Comandante Decreto","torre",52,3200,[["mimotirano",50],["cuervo",50]],"Decretos: prohíbe una orden (Habilidad u Objeto) cada turno.",{"setFlags":["boss:comandante"]}),
 "dia_uno_1": B("El Día Uno · El Gran Recibo","torre",56,4200,[["dia_uno",56]],"Cargo: daño a todos; Domiciliación: roba PM.",{"setFlags":["boss:dia_uno_1"]},phase="dia_uno_2"),
 "dia_uno_2": B("El Día Uno · La Mensualidad Eterna","torre",58,5200,[["dia_uno",58]],"Cuenta atrás 5→1: al llegar a 1 todos pierden sus PM. Improvisar en el turno 1 rompe el ciclo.",{"setFlags":["boss:dia_uno_2"]}),
}
# Nuevos bichos-jefe sin especie todavía: okupa, general_agenda, almirante, coronel_monzon, dia_uno → arte y SPECIES pendientes.
N = lambda cast,name,zone,lines,**kw: dict(cast=cast,name=name,zone=zone,lines=lines,**kw)
npcs = {
 # prólogo
 "leandro_casa": N("leandro","LEANDRO","casa",["¡Socio! La hoja de cálculo no se rellena sola. Hoy vengo con regalo: tres bichos en la mochila.","Celdín calcula, Farolín echa humo, Cañita va siempre fresquita. Elige, que es una inversión, no un regalo.","Y me piro, que tengo una reunión de inversores. Es un bar, pero es una reunión."],starter=True,after=["Diversifica, socio. Y trae ROI."]),
 "hugo_casa": N("hugo","HUGO","casa",["*sin levantar la vista del portátil* Has elegido bicho en cuatro coma siete segundos. Sin análisis de riesgo.","Combate rápido. Tengo una call en doce minutos."],showIf="starter",trainer={"canLose":True,"partyByStarter":{"excelin":[["farolin",5]],"farolin":[["canita",5]],"canita":[["excelin",5]]},"win":["Visto."],"lose":["Previsible. Una nicada no siempre sale bien."]},after=["Mi dashboard marca anomalías en el trastero. Te pasé el link. No lo has abierto, ¿verdad?"]),
 "beni_casa": N("beni","BENI","casa",["*con una caña en la mano* Tío, ¿vas a salvar Madrid? Me apunto. A todo. Siempre.","Bueno, luego me arrepiento. Pero me apunto."]),
 "anselmo": N("casero","DON ANSELMO","casa",["Muy buenas. Día 1. Ya sabes lo que toca.","…¿Oyes eso? El portal cruje. Eso no lo cubre la fianza. Baja al trastero y mira qué pasa."],setFlag="talk:anselmo"),
 # cap 1
 "leandro_lonja": N("leandro","LEANDRO","tetuan",["Me han congelado la Lonja de la Liquidez, socio.","Sin liquidez no hay mercado. Y sin mercado, no hay verbena.","Los vecinos dicen que el decreto original está ahí abajo, en las Cloacas del Canal."],quest="q_mercado"),
 "gael": N("gael","GAEL","tetuan",["Nico, tengo que apuntar a 40 vecinos a la verbena en 10 días y todos dicen «luego».","¿Qué hago? …Ya, ya: te lo pregunto a ti, y tú me preguntas a mí."],quest="sq_40hab"),
 "casero_calle": N("casero","DON ANSELMO","tetuan",["Hacia Chamberí no pasa nadie sin demostrar liquidez.","El orden es poder. El alquiler sube. Tu moral baja."],gate=F("ch1:casero_pagado"),after=["*se aparta* Una menos. Quedan cinco. …Nada, cosas mías."]),
 # cap 2
 "soraya_banco": N("soraya","SORAYA","chamberi",["¡Ay, mi amor! Mi algoritmo está en bucle: compra Calma, vende Pánico, dame un momentito que te explico…","…el rebalanceo, la alta frecuencia, el drawdown… total, que la Estación Fantasma me mete ruido.","¿Vamos? Cojo el abrigo y voy."],quest="q_olavide",textSpeed=2),
 "alba_terraza": N("alba","ALBA","chamberi",["Shh. Estoy repasando el reglamento de la comunidad. …Vale, ¿qué pasa?","Si me traes un café, te debo una. Y yo las deudas las dejo por escrito."],give={"item":"favor_alba"},showIf=None),
 "mei": N("mei","MEI","chamberi",["Crupier de Cartas Imposibles, a tu servicio. ¿Cambiamos cartas de piratas?","Tranquilo, nunca timo a nadie. Casi nunca."],quest="sq_cartas"),
 "julian": N("julian","JULIÁN «EL GORRÓN»","estacion_fantasma",["*nube de vapor* Me desahuciaron por «consumo de comida ajena». Aquí nadie me pide cuentas.","Me fui por los túneles y volví con flow y venganza. Esta baldosa es lo único que me queda. No te la doy."],boss="julian",after=["Vale, vale… ¿tenéis algo en la nevera? Pregunto por preguntar."]),
 # cap 3
 "vera_portal": N("vera","VERA","lavapies",["¡Ey! Aquí en el portal hay fiesta aunque el decreto diga silencio a las diez.","Me han robado el altavoz, mi vida. Y a Beni la guitarra: lo he visto llorar.","Traedme tres instrumentos y abrimos la Sala del Sótano."],quest="q_instrumentos"),
 "saul_nave": N("saul","SAÚL","lavapies",["Tenía un fin de semana libre al año y el decreto me lo ha quitado. UNO.","¿Una cañita y unas bravas antes de la Sala? No hay huevos."],quest="q_noche"),
 # cap 4
 "patriarca": N("patriarca","EL PATRIARCA","penafria",["A Valdecaldera no entra nadie sin su botella de orujo Legendario. Es tradición.","Y el pijama de invierno, que aquí por la noche hace un frío que pela."],quest="q_peaje",gate=F("ch4:peaje")),
 "peña_lista": N("vecina","LA PEÑA","penafria",["Comida del sábado: caldereta. Apuntaos a la lista: 1. Nico. 2. … ¿alguien más?","La obra de la sede se deshace sola cada noche. El constructor jura que él no ha sido."],quest="q_peña"),
 # cap 5
 "alba_notaria": N("alba","ALBA","sol",["Para entrar en el Palacio hace falta un Acta. Y yo te la firmo, que te conozco.","Sois un desastre, pero un desastre adorable."],give={"keyItem":"acta"}),
 "ariel": N("ariel","ARIEL","palacio",["Nada sale de aquí sin pasar por mi revisión. Ni tú. Ni tu estrategia.","Si todo está revisado tres veces, no le pasa nada malo a nadie. ¿Lo entiendes?"],boss="ariel",after=["¿Beni va con vosotros? …Tomad el plano. Lo he revisado tres veces. Aún no estoy tranquilo."]),
 "octavio": N("octavio","OCTAVIO","palacio",["Las vacaciones, por decreto. Los debates, ganados por decreto. Las risas, con cita previa.","Tu improvisación es caos, Nico. Y el caos se come las ciudades."],boss="octavio"),
 # cap 6
 "tio_autoescuela": N("tio","EL TÍO DE LA AUTOESCUELA","salamanca",["Sin teórico no hay carnet, y sin carnet no hay Panda Dorado.","Pregunta 1: si un bicho cruza en ámbar con una cuenta pendiente, ¿quién paga la multa?"],quest="q_carnet"),
 "bruno": N("bruno","BRUNO","salamanca",["La pista está al norte. O al sur. Bueno, depende de cómo lo mires. ¿Tú qué opinas? Pues eso, lo que tú digas."]),
 "conferencias": N("cipriano","CIPRIANO «EL CONFERENCIAS»","catacumbas",["Esto se hunde, como todo. Pero mirad qué arco. Siglo I. Os lo explico.","…Tres horas después: y por eso la puerta se abre con la respuesta C."]),
 "elias": N("elias","ELÍAS","bazar",["Mi negocio es pequeño, pero mi cartel es enorme. Y la gasolina, que dicen que mañana sube."],boss="elias_madre"),
 "madre_elias": N("madre","LA MADRE DE ELÍAS","bazar",["Aquí todo se cobra. Hasta el aire. ¿Una Coca-Cola? Uno cincuenta. Sí, a ti también."]),
 # cap 7
 "tanis": N("tanis","TANIS","torrevieja",["*voz de osito* Holaaa. Para entrar en Torrevieja tienes que demostrar que eres duro.","¡Abrazo de bienvenida!"],trainer={"canLose":True,"party":[["osazo",38],["osito",36]],"win":["Eres durito. Pasa, pasa."],"lose":["Ay, perdona, ¿te he apretado mucho?"]}),
 "fermin_puerto": N("fermin","FERMÍN","torrevieja",["Chavales, el Almirante nos ha embargado las Barcazas.","Tenía la lista hecha: dos barcos, 20 personas, a partes iguales.","El que no pague antes del viernes, un 10 % de interés. Con eso compramos bebida."],quest="q_inmobarcos"),
 "rodolfo": N("rodolfo","RODOLFO","casino",["Siéntate. Me he jugado los barcos del pueblo contra el Almirante para recuperarlos. Voy perdiendo.","Yo juego la partida guardada de otro. Hoy, la tuya."],boss="rodolfo",after=["Buena mano. Tomad las fichas: la ruta a la Laguna está en el reverso."]),
 "rufo": N("rufo","RUFO","torrevieja",["Seguro de casco para el barco, precio de amigo. Lee la letra pequeña. O no, mejor no."],shop=["poliza_dudosa","preferentes"]),
 "leandro_bar": N("leandro","LEANDRO","torrevieja",["¿Te he contado lo del chiringuito de horchata cripto? Casi sale. Es todo lo que puedo decir sin abogado."],quest="sq_leyenda"),
 # cap 8
 "mauro_villa": N("mauro","MAURO","bali",["Bienvenidos. Aquí el finde dura una semana, TODAS las semanas.","El monzón se lleva los planos cada tarde. Alquilad una moto y salid temprano, antes de que pegue el sol."],quest="q_villas"),
 "teo_obra": N("teo","TEO","bali",["La villa estará lista el finde que viene. Lo digo cada finde.","Mi vena chapucera no me deja hacer las cosas bien. Por eso salen geniales."],quest="sq_bali_planos"),
 # cap 9
 "anselmo_guardian": N("casero","DON ANSELMO","sol",["*se quita la gorra; el llavero brilla como un faro* Soy el Guardián del Kilómetro Cero.","Cada Día 1 que os cobraba, renovaba el sello. Vosotros pagabais tarde. Por eso se agrietó.","Tomad. El Recibo Pagado. Por una vez, invita la casa."],give={"keyItem":"recibo_pagado"}),
 # fijos
 "cuco": N("cuco","DON CUCO «EL CANTOR»","*",["*ajusta el micro* Y así acaba otro capítulo… con sentimiento."]),
 "jun": N("jun","JUN","usera",["Las entradas salen siete días antes, a las ocho en punto. Ni un minuto más tarde."],quest="sq_taquilla"),
 "ivo": N("ivo","IVO","retiro",["El sábado tengo carrera. ¿Te apuntas o te da miedo?"],quest="sq_carrera"),
}
for v in npcs.values():
    if v.get("showIf",1) is None: v.pop("showIf")
scenes = {
 "intro": {"trigger":True,"lines":[L("cuco","Buenas noches, Madrid… Soy Don Cuco, «El Cantor». No tengo micrófono propio, pero esta historia la canto yo."),L("cuco","Bajo la Puerta del Sol hay seis Baldosas que nadie ha visto y todos han pisado."),L("cuco","Son la chispa de Madrid: quedar sin avisar, improvisar, decir «venga, vamos»."),L("nico","Calle del Ladrillo 7. Tres noches sin dormir por el calor y una lista: 1. Recuperar las seis Baldosas."),L("hugo","Su compañero de piso, Hugo: pegado al portátil desde el amanecer."),L("hugo","Contesta con una palabra. Normalmente, «Visto.»"),L("cuco","Y hoy es Día 1… *nota sostenida* Madrid, ¡dale!")],"after":{"setFlags":["intro"]}},
 "portal_grieta": {"trigger":F("talk:anselmo"),"lines":[L("casero","…"),L("nico","¿Eso es la baldosa del portal? Está echando niebla."),L("beni","Tío, de la niebla salen bichos. ¿Vamos? Bueno, vamos. No sé decir que no.")],"after":{"setFlags":["ch0:grieta"]}},
 "fin_ch4": {"trigger":F("boss:presupuesto"),"lines":[L("nico","Nunca más organizo nada."),L("hugo","*por videollamada* ¿No decías eso la última vez?"),L("nico","…Cena de la peña: 1. Leandro. 2. Soraya. 3. …")],"after":{"setFlags":["ch4:fin"]}},
 "giro": {"trigger":F("boss:octavio"),"lines":[L("octavio","Idiota. Yo no robaba las baldosas, las ESCONDÍA. Algo debajo de Sol se las quiere comer."),L("comandante","*aplausos lentos* Gracias por reunirlas, Nico. Decreto final: confiscadas."),L("cuco","Y bajo Sol despertó el Día Uno. En cada calendario de Madrid apareció un «1». Y ya no se fue."),L("hugo","Llevo meses con esto en el dashboard. Os pasé el link. Tomad: las llaves del Panda Dorado."),L("nico","…No tengo carnet."),L("hugo","Visto."),L("octavio","Voy con vosotros. No lo hago por vosotros: es que el desorden me da urticaria.")],"after":{"setFlags":["ch5:giro"],"removeKeyItems":["baldosa_1","baldosa_2","baldosa_3","baldosa_4"],"giveKeyItems":["agenda_octavio"],"worldState":"dia_uno"}},
 "origen_torrevieja": {"trigger":F("enter:torrevieja"),"lines":[L("nico","Mirad el mar. Un plan sin improvisar es solo una lista con vistas."),L("soraya","Ay, qué bonito. Dame un momentito que hago una story.")],"after":{"setFlags":["ch7:origen"]}},
 "baldosa_cero": {"trigger":ALL(*[K(f"baldosa_{i}") for i in range(1,7)],K("recibo_pagado")),"lines":[L("octavio","Seis baldosas y un recibo pagado sobre la placa del Kilómetro Cero. Lo he calculado tres veces."),L("cuco","Y de la Puerta del Sol se alzó la Torre del Calendario, hecha con todos los planes cancelados de Madrid.")],"after":{"giveKeyItems":["baldosa_cero"],"setFlags":["ch9:torre"]}},
 "hugo_se_une": {"trigger":F("enter:torre_6"),"lines":[L("hugo","*cierra el portátil* Por una vez… improviso."),L("beni","¿Eso ha sido una frase de más de una palabra?"),L("hugo","Xd.")],"after":{"setFlags":["ch9:hugo_improvisa"]}},
 "final": {"trigger":F("boss:dia_uno_2"),"lines":[L("cuco","Y el cielo volvió a ser azul Madrid."),L("leandro","¡Verbena en la sede de la Peña Los Cucharones! ¡He traído el barril! Inversión a fondo perdido, socio."),L("vera","¡Pon salsa!"),L("soraya","Esta tarta está mal rebalanceada, dame un momentito."),L("fermin","La cuenta de la verbena, cuadrada. Un 10 % para los rezagados."),L("teo","La villa, el finde que viene. Prometido."),L("julian","*con la boca llena* ¿De quién era este trozo?"),L("octavio","Los vasos no están alineados. Me quedo hasta el final igualmente."),L("hugo","Visto. …Ha estado bien."),L("nico","Nunca más organizo nada. *escribe «1.» en una lista nueva*"),L("casero","*ding dong* Día 1, campeón.")],"after":{"setFlags":["fin"],"worldState":"normal"}},
}
worldStates = {"normal":{"sky":"#87CEEB","shopMult":1,"encLvlBonus":0},"dia_uno":{"sky":"#8a8f99","shopMult":1.25,"encLvlBonus":3,"doorbellEverySec":90}}
data = {"version":2,"title":"MADRID LEYENDAS","subtitle":"Las Baldosas del Kilómetro Cero","heroes":heroes,"skillsNew":skillsNew,"keyItems":keyItems,"vehicles":vehicles,"zones":zones,"chapters":chapters,"quests":quests,"bosses":bosses,"npcs":npcs,"scenes":scenes,"worldStates":worldStates,
 "todo":{"newCast":["soraya","fermin","teo","julian","alba","mei","saul","ariel","bruno","cipriano","tio","elias","madre","tanis","rodolfo","rufo","gael","mauro","jun","ivo","patriarca"],"newSpecies":["okupa","general_agenda","almirante","coronel_monzon","dia_uno"],"removed":["STORY.badges","gimnasios gym_*","Liga/Alto Mando/Campeón","G.badges en JOINS"]}}
# checks
for qid,q in quests.items():
    assert q["giver"] in npcs or q["giver"] in ("cadena_favores","ariel_moncloa"), (qid,q["giver"])
for b in bosses.values(): assert b["zone"] in zones, b
for n in npcs.values(): assert n["zone"] in zones or n["zone"]=="*", n
print(json.dumps(data, ensure_ascii=False, indent=1)[:0] or "ok")
open(sys.argv[1],"w").write(json.dumps(data, ensure_ascii=False, indent=1)+"\n")
