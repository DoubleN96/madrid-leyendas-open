// Madrid Leyendas — datos de juego: elementos, tabla de debilidades, movimientos y bichos (solo enemigos),
// objetos y equipo. Las fórmulas y los héroes están en rules.js.

const TYPES = ['CASTIZO','HUMO','CAÑA','PAPEL','LADRILLO','RED','TÓXICO','MÚSCULO','ESPECTRO'];

const TYPE_COLOR = {
  CASTIZO:'#c8b89a', HUMO:'#e0623a', 'CAÑA':'#e8b830', PAPEL:'#5aa0d8', LADRILLO:'#b0563a',
  RED:'#3ac8c0', 'TÓXICO':'#9a5ac8', 'MÚSCULO':'#d84a5a', ESPECTRO:'#5a4a8a',
};

// atacante -> defensor -> multiplicador (ausente = 1).
// Triángulo inicial: PAPEL > CAÑA > HUMO > PAPEL.
const CHART = {
  CASTIZO:  { RED:2, 'TÓXICO':2, LADRILLO:.5, 'MÚSCULO':.5, ESPECTRO:0 },         // el abuelo desenchufa el router y barre la rata
  HUMO:     { PAPEL:2, RED:2, HUMO:.5, 'CAÑA':.5, LADRILLO:.5 },                   // quema folios, recalienta servidores
  'CAÑA':   { HUMO:2, LADRILLO:2, 'CAÑA':.5, PAPEL:.5, 'TÓXICO':.5 },               // apaga el humo, humedades en la pared
  PAPEL:    { 'CAÑA':2, LADRILLO:2, 'TÓXICO':2, HUMO:.5, PAPEL:.5, RED:.5 },        // posavasos, licencia de obra, acta de inspección
  LADRILLO: { HUMO:2, RED:2, LADRILLO:.5, 'MÚSCULO':.5, 'CAÑA':.5 },                // chimenea y paredes que matan el wifi
  RED:      { PAPEL:2, ESPECTRO:2, RED:.5, LADRILLO:.5, CASTIZO:.5 },              // digitaliza papeles, cámaras que pillan fantasmas
  'TÓXICO': { 'MÚSCULO':2, 'CAÑA':2, CASTIZO:2, 'TÓXICO':.5, LADRILLO:.5, ESPECTRO:.5 },
  'MÚSCULO':{ CASTIZO:2, LADRILLO:2, ESPECTRO:.5, 'TÓXICO':.5, HUMO:.5 },          // puñetazos al humo no sirven
  ESPECTRO: { ESPECTRO:2, 'MÚSCULO':2, CASTIZO:0, LADRILLO:.5, RED:.5 },            // asusta al de gimnasio
};

const M = (name, type, power, acc, desc, effect, chance) =>
  Object.assign({ name, type, power, acc, desc }, effect ? { effect } : {}, chance ? { chance } : {});

const MOVES = {
  // CASTIZO
  empujon:      M('Empujón', 'CASTIZO', 40, 100, 'Un empujoncito de hora punta en la línea 1.'),
  mordisquito:  M('Mordisquito', 'CASTIZO', 45, 100, 'Pequeño pero insistente, como el casero.'),
  picotazo:     M('Picotazo', 'CASTIZO', 45, 100, 'Picotea como quien busca migas en la terraza.'),
  afanar:       M('Afanar', 'CASTIZO', 55, 100, 'Te quita algo de vida y se la queda. Clásico.', 'drain'),
  chotis:       M('Chotis Giratorio', 'CASTIZO', 65, 100, 'Da vueltas sobre una baldosa y te arrolla.'),
  bravas:       M('Bravas Picantes', 'CASTIZO', 80, 95, 'Pican tanto que el rival baja la guardia.', 'defDown', 20),
  verbena:      M('Verbena', 'CASTIZO', 100, 85, 'Toda la fiesta de San Isidro cae encima. Marea.', 'conf', 20),
  chuleria:     M('Chulería', 'CASTIZO', 0, 100, 'Se pone chulo: sube su ataque.', 'atkUp'),
  cotilleo:     M('Cotilleo', 'CASTIZO', 0, 100, 'Se entera de sus miserias: baja su defensa.', 'defDown'),
  sermon:       M('Sermón', 'CASTIZO', 0, 100, 'Un sermón eterno: deja al rival sin voz y sin hechizos.', 'mute'),
  siesta:       M('Siesta', 'CASTIZO', 0, 70, 'Le canta una nana a las cuatro de la tarde. Duerme.', 'sleep'),
  // HUMO
  calada:       M('Calada', 'HUMO', 40, 100, 'Una calada y el aire se vuelve gris.'),
  vaharada:     M('Vaharada', 'HUMO', 65, 95, 'Aliento caliente de bar a las seis de la mañana.', 'spdDown', 20),
  bocanada:     M('Bocanada Ardiente', 'HUMO', 80, 95, 'Humo en la cara, nada personal.'),
  humareda:     M('Humareda', 'HUMO', 95, 85, 'No se ve ni la Puerta de Alcalá.'),
  barbacoa:     M('Barbacoa Ilegal', 'HUMO', 115, 75, 'En la azotea, sin permiso y con viento.'),
  cortina_humo: M('Cortina de Humo', 'HUMO', 0, 100, 'Se esconde en su nube: sube su defensa.', 'defUp'),
  // CAÑA
  chorro_cana:  M('Chorro de Caña', 'CAÑA', 40, 100, 'Directo del grifo, bien tirada.'),
  espumazo:     M('Espumazo', 'CAÑA', 60, 100, 'Dos dedos de espuma en toda la cara.'),
  ronda:        M('Ronda de Cañas', 'CAÑA', 80, 95, 'Invita la casa. Y la casa pega fuerte.'),
  grifo:        M('Grifo Abierto', 'CAÑA', 110, 80, 'Nadie cierra el grifo. Inundación en el bar.'),
  brindis:      M('Brindis', 'CAÑA', 0, 100, '¡Por nosotros! Sube su ataque.', 'atkUp'),
  tapa_gratis:  M('Tapa Gratis', 'CAÑA', 0, 100, 'Con la caña viene una tapa: recupera PS.', 'heal'),
  // PAPEL
  corte_folio:  M('Corte de Folio', 'PAPEL', 40, 100, 'El dolor más pequeño y más traicionero.'),
  grapadora:    M('Grapadora', 'PAPEL', 55, 100, 'Clac, clac. Grapado al expediente.'),
  recargo:      M('Recargo del 21%', 'PAPEL', 65, 100, 'Le aplica el IVA a la defensa.', 'defDown', 30),
  dia_cobro:    M('Día de Cobro', 'PAPEL', 70, 100, 'Cobra a fin de mes, a costa del rival.', 'drain'),
  fotocopia:    M('Fotocopia', 'PAPEL', 80, 95, 'Mil copias calentitas en la cara.'),
  excel_sagrado:M('Tabla Sagrada', 'PAPEL', 95, 90, 'Una tabla dinámica de poder infinito.'),
  decreto:      M('Decreto', 'PAPEL', 110, 80, 'Publicado en el boletín: el rival obedece y sufre.'),
  burocracia:   M('Burocracia', 'PAPEL', 0, 85, 'Ventanilla equivocada: se queda paralizado.', 'para'),
  papeleo:      M('Papeleo', 'PAPEL', 0, 100, 'Se parapeta tras carpetas: sube su defensa.', 'defUp'),
  // LADRILLO
  ladrillazo:   M('Ladrillazo', 'LADRILLO', 40, 100, 'Un ladrillo visto. Muy visto. En la cabeza.'),
  cascote:      M('Cascote', 'LADRILLO', 60, 100, 'Restos de obra que vuelan sin avisar.'),
  hormigonera:  M('Hormigonera', 'LADRILLO', 85, 90, 'Gira y gira y te deja hecho cemento.'),
  pelotazo:     M('Pelotazo Inmobiliario', 'LADRILLO', 110, 80, 'Recalificación salvaje del terreno rival.'),
  andamio:      M('Andamio', 'LADRILLO', 0, 100, 'Se monta un andamio: sube su defensa.', 'defUp'),
  obras:        M('Obras sin Fin', 'LADRILLO', 0, 95, 'Corta la calle hasta 2030: baja su velocidad.', 'spdDown'),
  // RED
  ping:         M('Ping', 'RED', 40, 100, 'Responde en 3 ms y duele en 3 ms.'),
  spam:         M('Spam', 'RED', 55, 100, 'Cien correos de golpe. Ataque baja.', 'atkDown', 20),
  descarga:     M('Descarga', 'RED', 70, 100, 'Se baja tus PS sin preguntar.', 'drain'),
  pantallazo_azul: M('Pantallazo Azul', 'RED', 95, 85, 'Todo se congela. Reinicie para continuar.', 'para', 20),
  ddos:         M('Ataque DDoS', 'RED', 110, 80, 'Un millón de peticiones por segundo.'),
  actualizacion:M('Actualización Obligatoria', 'RED', 0, 70, 'No apague el equipo. El rival se duerme.', 'sleep'),
  fibra:        M('Fibra Óptica', 'RED', 0, 100, 'Se conecta a 1 Gb: sube su velocidad.', 'spdUp'),
  cookies:      M('Aceptar Cookies', 'RED', 0, 100, 'Le rastrea todo: baja su defensa.', 'defDown'),
  // TÓXICO
  escupitajo:   M('Escupitajo', 'TÓXICO', 40, 100, 'Asqueroso y a veces envenena.', 'poison', 20),
  charco:       M('Charco Sucio', 'TÓXICO', 60, 100, 'Lo pisas con calcetín blanco.', 'poison', 30),
  vapor_toxico: M('Vapor Tóxico', 'TÓXICO', 80, 95, 'Sabor a sandía química.', 'poison', 20),
  contenedor:   M('Contenedor Volcado', 'TÓXICO', 105, 80, 'Huelga de basuras en un solo golpe.', 'poison', 30),
  mal_rollo:    M('Mal Rollo', 'TÓXICO', 0, 90, 'Mete cizaña: el rival queda envenenado.', 'poison'),
  olor:         M('Olor a Alcantarilla', 'TÓXICO', 0, 100, 'Huele tanto que baja su ataque.', 'atkDown'),
  // MÚSCULO
  collejon:     M('Collejón', 'MÚSCULO', 40, 100, 'Una colleja cariñosa, de las de antes.'),
  abrazo_oso:   M('Abrazo de Oso', 'MÚSCULO', 65, 100, 'Achuchón que cruje costillas.'),
  press_banca:  M('Press de Banca', 'MÚSCULO', 85, 90, 'Cien kilos de argumentos.'),
  dia_pierna:   M('Día de Pierna', 'MÚSCULO', 110, 80, 'El día que nadie quiere. Patada histórica.'),
  proteina:     M('Batido de Proteína', 'MÚSCULO', 0, 100, 'Sabor vainilla: sube su ataque.', 'atkUp'),
  calentamiento:M('Calentamiento', 'MÚSCULO', 0, 100, 'Estira y salta: sube su velocidad.', 'spdUp'),
  // ESPECTRO
  susto:        M('Susto', 'ESPECTRO', 40, 100, '¡Bu! En el andén vacío.'),
  lenguetazo:   M('Lengüetazo Frío', 'ESPECTRO', 60, 100, 'Corriente de aire de estación cerrada.', 'spdDown', 20),
  psicofonia:   M('Psicofonía', 'ESPECTRO', 80, 95, 'Voces grabadas en una cinta de casete. Pueden confundir.', 'conf', 25),
  tren_fantasma:M('Último Tren Fantasma', 'ESPECTRO', 105, 80, 'Pasa sin parar y te lleva por delante.'),
  desaparecer:  M('Desaparecer', 'ESPECTRO', 0, 100, 'Se vuelve medio invisible: sube su defensa.', 'defUp'),
  mal_de_ojo:   M('Mal de Ojo', 'ESPECTRO', 0, 90, 'Una mirada torcida que te deja confuso.', 'conf'),
};

// Aprendizajes compartidos por línea evolutiva (la forma evolucionada sigue la misma lista).
const L = {
  excel:   [[1,'empujon'],[3,'corte_folio'],[7,'burocracia'],[10,'grapadora'],[13,'cascote'],[17,'recargo'],[21,'papeleo'],[25,'dia_cobro'],[30,'fotocopia'],[34,'descarga'],[38,'excel_sagrado'],[44,'decreto']],
  farol:   [[1,'empujon'],[4,'calada'],[7,'collejon'],[11,'cortina_humo'],[14,'vaharada'],[19,'chuleria'],[23,'bocanada'],[28,'susto'],[33,'psicofonia'],[38,'humareda'],[45,'barbacoa']],
  cana:    [[1,'empujon'],[4,'chorro_cana'],[8,'brindis'],[12,'espumazo'],[15,'collejon'],[20,'tapa_gratis'],[24,'ronda'],[29,'abrazo_oso'],[34,'press_banca'],[40,'grifo'],[45,'dia_pierna']],
  rata:    [[1,'mordisquito'],[3,'cotilleo'],[8,'afanar'],[13,'escupitajo'],[17,'chotis'],[24,'chuleria'],[30,'bravas'],[38,'verbena']],
  palomo:  [[1,'picotazo'],[4,'cotilleo'],[9,'vaharada'],[14,'chotis'],[20,'calentamiento'],[26,'bravas'],[34,'verbena']],
  alcant:  [[1,'mordisquito'],[1,'escupitajo'],[8,'olor'],[13,'charco'],[19,'afanar'],[26,'vapor_toxico'],[34,'contenedor']],
  vape:    [[1,'calada'],[3,'escupitajo'],[8,'mal_rollo'],[13,'charco'],[19,'cortina_humo'],[24,'vapor_toxico'],[30,'bocanada'],[38,'contenedor']],
  charco:  [[1,'chorro_cana'],[4,'escupitajo'],[9,'olor'],[14,'charco'],[19,'espumazo'],[24,'tapa_gratis'],[30,'vapor_toxico'],[38,'grifo']],
  bug:     [[1,'ping'],[4,'cookies'],[9,'spam'],[14,'fibra'],[19,'descarga'],[24,'actualizacion'],[30,'pantallazo_azul'],[40,'ddos']],
  moneda:  [[1,'empujon'],[3,'corte_folio'],[8,'papeleo'],[13,'grapadora'],[18,'afanar'],[24,'recargo'],[28,'dia_cobro'],[34,'excel_sagrado'],[42,'decreto']],
  bolsin:  [[1,'empujon'],[3,'afanar'],[8,'cotilleo'],[13,'chotis'],[19,'siesta'],[25,'bravas'],[33,'verbena']],
  ladrillo:[[1,'empujon'],[3,'ladrillazo'],[7,'andamio'],[11,'cascote'],[16,'obras'],[22,'collejon'],[27,'hormigonera'],[34,'abrazo_oso'],[41,'pelotazo']],
  camion:  [[1,'empujon'],[4,'ladrillazo'],[8,'calentamiento'],[12,'collejon'],[17,'cascote'],[23,'abrazo_oso'],[28,'hormigonera'],[34,'press_banca'],[40,'pelotazo'],[46,'dia_pierna']],
  ardilla: [[1,'mordisquito'],[4,'calentamiento'],[9,'afanar'],[14,'cascote'],[19,'chotis'],[25,'cotilleo'],[31,'bravas'],[39,'verbena']],
  duende:  [[1,'susto'],[3,'afanar'],[9,'mal_de_ojo'],[15,'lenguetazo'],[21,'grapadora'],[27,'psicofonia'],[35,'tren_fantasma']],
  fantasma:[[1,'susto'],[3,'desaparecer'],[9,'lenguetazo'],[15,'mal_de_ojo'],[21,'ping'],[27,'psicofonia'],[35,'tren_fantasma']],
  farola:  [[1,'susto'],[1,'calada'],[9,'desaparecer'],[15,'lenguetazo'],[21,'vaharada'],[27,'psicofonia'],[33,'humareda'],[40,'tren_fantasma']],
  mimo:    [[1,'susto'],[3,'mal_de_ojo'],[8,'collejon'],[13,'lenguetazo'],[18,'desaparecer'],[24,'abrazo_oso'],[30,'psicofonia'],[36,'press_banca'],[42,'tren_fantasma']],
  clima:   [[1,'chorro_cana'],[3,'fibra'],[9,'siesta'],[15,'espumazo'],[21,'ping'],[27,'ronda'],[35,'grifo']],
  gaviota: [[1,'picotazo'],[3,'chorro_cana'],[9,'calentamiento'],[15,'espumazo'],[21,'afanar'],[27,'ronda'],[35,'grifo']],
  medusa:  [[1,'chorro_cana'],[1,'escupitajo'],[9,'mal_rollo'],[15,'charco'],[21,'espumazo'],[27,'vapor_toxico'],[35,'grifo'],[42,'contenedor']],
  cuervo:  [[1,'picotazo'],[1,'susto'],[9,'mal_de_ojo'],[15,'afanar'],[21,'lenguetazo'],[27,'psicofonia'],[35,'tren_fantasma']],
  oso:     [[1,'empujon'],[3,'collejon'],[8,'proteina'],[13,'abrazo_oso'],[18,'siesta'],[24,'cascote'],[30,'press_banca'],[38,'dia_pierna']],
  dragon:  [[1,'collejon'],[1,'calada'],[10,'proteina'],[18,'bocanada'],[26,'abrazo_oso'],[32,'press_banca'],[38,'humareda'],[44,'dia_pierna']],
  punk:    [[1,'ping'],[1,'escupitajo'],[9,'spam'],[15,'mal_rollo'],[21,'charco'],[27,'descarga'],[33,'vapor_toxico'],[39,'pantallazo_azul'],[45,'contenedor']],
  polilla: [[1,'calada'],[4,'corte_folio'],[9,'cortina_humo'],[14,'vaharada'],[19,'burocracia'],[25,'bocanada'],[30,'fotocopia'],[36,'humareda'],[44,'barbacoa']],
  madrono: [[1,'empujon'],[1,'ladrillazo'],[10,'chuleria'],[18,'cascote'],[26,'chotis'],[32,'hormigonera'],[38,'bravas'],[45,'pelotazo']],
};

const S = (name, types, shape, color, scale, base, learn, catchRate, xp, dex, evo, stage) =>
  Object.assign({ name, types, shape, color, scale, base, learn, catch: catchRate, xp, dex },
    evo ? { evo: { lvl: evo[0], to: evo[1] } } : {}, stage !== undefined ? { stage } : {});
const B = (hp, atk, def, spd) => ({ hp, atk, def, spd });

const SPECIES = {
  // Iniciales
  excelin:   S('Celdín', ['PAPEL'], 'partner', 0x4a9a5a, 0.9, B(64,60,72,58), L.excel, 45, 64, 'Nace en una celda A1 y ya quiere combinar todas las demás.', [16,'excelor'], 0),
  excelor:   S('Celdor', ['PAPEL'], 'partner', 0x2e8a4a, 1.1, B(88,88,104,90), L.excel, 45, 142, 'Domina las macros y te mira mal si usas Ctrl+C con el ratón.', [32,'excelator'], 1),
  excelator: S('Celdator', ['PAPEL','RED'], 'partner', 0x1a7040, 1.3, B(110,118,126,116), L.excel, 45, 236, 'Su hoja de cálculo tiene tantas pestañas que llega hasta Toledo.', null, 2),
  farolin:   S('Farolín', ['HUMO'], 'lamp', 0xe8783a, 0.9, B(56,72,52,74), L.farol, 45, 64, 'Se enciende solo cuando alguien dice «la última y nos vamos».', [16,'farolazo']),
  farolazo:  S('Farolazo', ['HUMO'], 'lamp', 0xd8502a, 1.1, B(78,106,80,106), L.farol, 45, 142, 'Se tira faroles tan grandes que ilumina media Gran Vía.', [32,'farolon']),
  farolon:   S('Farolón', ['HUMO','ESPECTRO'], 'lamp', 0xb8301e, 1.3, B(96,134,100,140), L.farol, 45, 236, 'Vicepresidente honorario del humo. Nadie sabe cuándo apareció ni cuándo se va.'),
  canita:    S('Cañita', ['CAÑA'], 'blob', 0xf0c040, 0.9, B(72,60,66,56), L.cana, 45, 64, 'Siempre medio llena: es optimista por naturaleza.', [16,'doblete']),
  doblete:   S('Doblete', ['CAÑA'], 'blob', 0xe0a020, 1.1, B(98,88,94,90), L.cana, 45, 142, 'Por un euro más, el doble de problemas.', [32,'jarrazo']),
  jarrazo:   S('Jarrazo', ['CAÑA','MÚSCULO'], 'blob', 0xc87810, 1.35, B(124,124,120,102), L.cana, 45, 236, 'Un litro de puro músculo. Lo sirven en jarra helada y con amenaza.'),
  // Ciudad
  ratilla:   S('Ratilla', ['CASTIZO'], 'rat', 0xa08060, 0.85, B(48,62,46,72), L.rata, 230, 52, 'Conoce todos los bares de Tetuán por la puerta de atrás.', [18,'ratonbar']),
  ratonbar:  S('Ratón de Bar', ['CASTIZO'], 'rat', 0x7a5a3a, 1.1, B(72,94,76,108), L.rata, 110, 128, 'Pide «lo de siempre» y nadie se atreve a preguntarle qué es.'),
  palomo:    S('Palomo', ['CASTIZO'], 'bird', 0x9aa0b0, 0.85, B(50,56,48,76), L.palomo, 240, 50, 'Come pipas de terraza ajena con total impunidad.', [20,'palomazo']),
  palomazo:  S('Palomazo', ['CASTIZO'], 'bird', 0x6a7088, 1.15, B(78,88,80,114), L.palomo, 110, 130, 'Domina la Plaza Mayor. Tiene tarifa por foto.'),
  ratalcantarilla: S('Rata de Alcantarilla', ['TÓXICO'], 'rat', 0x5a6a3a, 1.0, B(70,80,70,90), L.alcant, 150, 88, 'Vive bajo la calle y cobra peaje a los cables de fibra.'),
  vapin:     S('Vapín', ['TÓXICO'], 'vape', 0xb890e0, 0.85, B(50,62,66,60), L.vape, 200, 56, 'Huele a chuche de mango. Tú no quieres saber de qué está hecho.', [24,'vapeador']),
  vapeador:  S('Vapeador', ['TÓXICO'], 'vape', 0x8a5ac8, 1.15, B(80,96,104,94), L.vape, 90, 140, 'Echa nubes tan densas que lo multan por niebla en la M-30.'),
  charquito: S('Charquito', ['TÓXICO','CAÑA'], 'blob', 0x7ab0a0, 0.85, B(66,58,72,50), L.charco, 190, 58, 'Mezcla de caña derramada y algo que prefieres ignorar.', [22,'charcazo']),
  charcazo:  S('Charcazo', ['TÓXICO','CAÑA'], 'blob', 0x3a8a70, 1.2, B(100,92,110,78), L.charco, 90, 145, 'Nunca se seca. Los zapatos blancos tiemblan al verlo.'),
  bugcito:   S('Bugcito', ['RED'], 'glitch', 0x40d0c8, 0.85, B(46,64,50,90), L.bug, 190, 58, 'Aparece en producción un viernes a las seis.', [22,'pantallazo']),
  pantallazo:S('Pantallazo', ['RED'], 'glitch', 0x2060e0, 1.15, B(70,104,76,124), L.bug, 90, 145, 'Azul, inmenso y sin botón de cerrar.'),
  monedin:   S('Monedín', ['PAPEL'], 'coin', 0xd8c050, 0.85, B(50,52,70,80), L.moneda, 180, 60, 'Siempre se cae debajo de la máquina de tabaco.', [26,'monedon']),
  monedon:   S('Monedón', ['PAPEL'], 'coin', 0xc89a10, 1.3, B(100,116,130,124), L.moneda, 45, 232, 'Te cobra comisión por mirarle. Y otra por dejar de mirarle.'),
  bolsin:    S('Bolsín', ['CASTIZO'], 'bag', 0xc87850, 1.0, B(80,70,90,60), L.bolsin, 160, 80, 'Lleva dentro un táper, tres llaves y la paciencia de todo un mercado.'),
  ladrillin: S('Ladrillín', ['LADRILLO'], 'wall', 0xc0683a, 0.9, B(60,66,96,28), L.ladrillo, 190, 60, 'Visto de cerca es un ladrillo. Visto de lejos, también.', [25,'murallon']),
  murallon:  S('Murallón', ['LADRILLO'], 'wall', 0x983a20, 1.25, B(96,102,144,38), L.ladrillo, 75, 150, 'Sube el alquiler un 10% cada vez que lo miras.'),
  camionete: S('Camionete', ['LADRILLO','MÚSCULO'], 'truck', 0xd09040, 0.95, B(66,76,80,38), L.camion, 150, 66, 'Aparca en doble fila y pone los cuatro intermitentes.', [28,'trailer']),
  trailer:   S('Tráiler', ['LADRILLO','MÚSCULO'], 'truck', 0xa85a18, 1.35, B(120,130,140,80), L.camion, 45, 230, 'Lleva una mudanza entera y la descarga encima de quien moleste.'),
  ardillacapa: S('Ardillacapa', ['CASTIZO'], 'squirrel', 0xc8804a, 0.85, B(50,58,46,90), L.ardilla, 210, 54, 'Lleva capa madrileña en pleno agosto por principios.', [20,'ardillon']),
  ardillon:  S('Ardillón', ['CASTIZO'], 'squirrel', 0x9a5028, 1.15, B(76,96,74,124), L.ardilla, 100, 135, 'Salta de árbol en árbol del Retiro sin pisar el suelo ni pagar entrada.'),
  // Espectros
  duende:    S('Duende Joyero', ['ESPECTRO'], 'imp', 0x8a6ad0, 1.0, B(64,88,66,112), L.duende, 90, 110, 'Te tasa el reloj con la mirada antes de que lo notes.'),
  fantasmin: S('Fantasmín de Andén', ['ESPECTRO'], 'jelly', 0xb0b8e8, 0.95, B(54,72,58,96), L.fantasma, 150, 80, 'Lleva décadas esperando un tren que no para en esta estación.'),
  farolafantasma: S('Farola Fernandina', ['ESPECTRO'], 'lamp', 0x6a8ac0, 1.1, B(72,96,86,88), L.farola, 100, 105, 'Alumbra calles que ya no existen con luz de otro siglo.'),
  mimo:      S('Mimo de Sol', ['ESPECTRO'], 'mime', 0xe8e0f0, 0.9, B(54,70,60,76), L.mimo, 170, 62, 'Finge estar atrapado en una caja. Tú finges no verlo.', [30,'mimotirano']),
  mimotirano:S('Mimo Tirano', ['ESPECTRO','MÚSCULO'], 'mime', 0x8a3ac8, 1.3, B(110,130,110,120), L.mimo, 45, 228, 'Ya no finge la pared invisible: la levanta y te la tira.'),
  cuervo:    S('Cuervo Padrino', ['ESPECTRO'], 'crow', 0x3a3050, 1.15, B(84,112,76,120), L.cuervo, 60, 150, 'Te hace una oferta que no puedes rechazar a cambio de un cacahuete.'),
  // Retiro y agua
  climatin:  S('Climatín', ['CAÑA'], 'cloudy', 0xa0c8f0, 1.0, B(70,70,80,80), L.clima, 140, 90, 'Llueve justo cuando tiendes la ropa. Es su único hobby.'),
  gaviota:   S('Gaviota del Estanque', ['CAÑA'], 'bird', 0xe8eef0, 1.0, B(64,80,60,106), L.gaviota, 140, 95, 'Vino de la costa, vio el estanque del Retiro y ya se cree marinera.'),
  medusa:    S('Medusa del Estanque', ['CAÑA','TÓXICO'], 'jelly', 0xe080c0, 1.05, B(80,76,90,94), L.medusa, 110, 110, 'Nadie sabe cómo llegó a una barca de alquiler. Pica igual.'),
  osito:     S('Osito Abrazón', ['MÚSCULO'], 'bear', 0xb07a50, 0.9, B(76,84,62,40), L.oso, 160, 66, 'Fiestero amoroso: abraza a todo el mundo a las cinco de la mañana.', [30,'osazo']),
  osazo:     S('Osazo', ['MÚSCULO'], 'bear', 0x7a4a2a, 1.4, B(140,150,110,70), L.oso, 45, 232, 'Su abrazo es una llave de lucha con mucho cariño.'),
  escamarron:S('Escamarrón', ['MÚSCULO','HUMO'], 'dragon', 0xd04a3a, 1.3, B(100,120,100,100), L.dragon, 45, 200, 'Echa humo por la nariz después de cada serie de sentadillas.'),
  toxitarra: S('Tóxitarra', ['RED','TÓXICO'], 'punk', 0x6ad040, 1.15, B(84,110,84,116), L.punk, 60, 155, 'Toca tres acordes, desafina los cuatro y lo retransmite en directo.'),
  polillin:  S('Polillín', ['HUMO'], 'moth', 0xd8a070, 0.85, B(52,56,50,80), L.polilla, 190, 54, 'Vuela hacia la luz de la pantalla a las tres de la madrugada.', [30,'polilla']),
  polilla:   S('Polilla Burnout', ['HUMO','PAPEL'], 'moth', 0x8a4a6a, 1.3, B(100,124,100,146), L.polilla, 45, 232, 'Quemada de tanto trabajar, sigue entregando informes en llamas.'),
  madronero: S('Osezno del Madroño', ['CASTIZO','LADRILLO'], 'bear', 0xc0301e, 1.25, B(120,120,140,120), L.madrono, 5, 260, 'Dicen que solo sale si cuentas hasta diez sin mirar el móvil. Nadie lo ha logrado.'),
};

// jefes que antes eran un bicho normal: especie propia (misma base) para que tengan arte y nombre propios
for (const [id, base, name, dex] of [['rata_reina', 'ratalcantarilla', 'Rata Reina del Canal', 'Lleva corona de chapas y el decreto original en la tripa.'],
  ['vecino_silencio', 'murallon', 'Vecino del Silencio', 'Pared con zapatillas de andar por casa. Golpea a las diez en punto.'],
  ['presupuesto', 'ladrillin', 'Presupuesto Infinito', 'Una pila de facturas con casco de obra. Cada golpe le saca una partida nueva.']])
  SPECIES[id] = { ...SPECIES[base], name, dex, xp:(SPECIES[base].xp || 60) + 40 };

// ---------------- objetos y equipo ----------------
// consumibles: heal (PV) · mp (PM) · revive · cure (quita estados)
// equipo: slot weapon/armor/shield/helmet/acc · who = quién lo puede llevar (vacío = todos) · suma a str/def/agi/int/luck
const ALL = ['nico','beni','leandro','vera','soraya','lola','octavio','fermin','teo','hugo'];
// los héroes que se unen más tarde llevan lo mismo que su «parecido» del grupo inicial
const LIKE = { soraya:['vera','nico'], lola:['nico','beni'], octavio:['leandro'], fermin:['beni'], teo:['beni'], hugo:['leandro','nico'] };
const EQ = (slot, name, price, bon, who, desc) => Object.assign({ name, kind:'equip', slot, price,
  who:who ? [...who, ...Object.keys(LIKE).filter(h => LIKE[h].some(x => who.includes(x)))] : ALL, desc }, bon);
const ITEMS = {
  bocata:     { name:'Bocata de calamares', kind:'heal', amount:35, price:12, desc:'Recupera 35 PV. Mejor con limón.' },
  tortilla:   { name:'Pincho de tortilla', kind:'heal', amount:90, price:60, desc:'Recupera 90 PV. Con cebolla, sin debate.' },
  tupper:     { name:'Tupper de la abuela', kind:'heal', amount:9999, price:400, desc:'Restaura todos los PV. Y hay que devolver el tupper.' },
  horchata:   { name:'Horchata fresquita', kind:'mp', amount:25, price:180, desc:'Recupera 25 PM.' },
  manzanilla: { name:'Manzanilla', kind:'cure', cures:['poison'], price:10, desc:'Cura el veneno.' },
  botiquin:   { name:'Botiquín de farmacia', kind:'cure', cures:['poison','para','sleep','conf'], price:45, desc:'Quita veneno, parálisis, sueño y confusión.' },
  cafe:       { name:'Café de tres minutos', kind:'revive', price:280, desc:'Revive a un compañero con la mitad de PV.' },
  // armas
  paraguas:   EQ('weapon', 'Paraguas plegable', 30, { str:5 }, null, 'Para la lluvia y para lo que surja.'),
  barra_pan:  EQ('weapon', 'Barra de pan duro', 60, { str:8 }, ['nico','beni'], 'De anteayer. Peligrosísima.'),
  calculadora:EQ('weapon', 'Calculadora científica', 70, { str:3, int:4 }, ['leandro'], 'Suma, resta y golpea.'),
  microfono:  EQ('weapon', 'Micrófono inalámbrico', 90, { str:6, int:2 }, ['vera'], 'Uno, dos, probando.'),
  palo_selfie:EQ('weapon', 'Palo de selfi extensible', 110, { str:11 }, ['nico','vera'], 'Alcance de turista profesional.'),
  llave_inglesa:EQ('weapon', 'Llave inglesa', 320, { str:17 }, ['nico','beni'], 'Arregla grifos y discusiones.'),
  tubo_planos:EQ('weapon', 'Tubo de planos', 340, { str:7, int:9 }, ['leandro'], 'Dentro, el proyecto de su vida.'),
  vinilo:     EQ('weapon', 'Vinilo afilado', 420, { str:14, int:4 }, ['vera'], 'Una edición limitada muy cortante.'),
  bate:       EQ('weapon', 'Bate de la Casa de Campo', 470, { str:25 }, ['nico','beni'], 'Sabe a domingo de béisbol.'),
  abanico:    EQ('weapon', 'Abanico de flamenca', 490, { str:20, agi:4 }, ['nico','vera'], 'Clac. Y te ha dado.'),
  pluma:      EQ('weapon', 'Pluma de notaría', 540, { str:11, int:15 }, ['leandro'], 'Firma contratos y sentencias.'),
  paellera:   EQ('weapon', 'Paellera gigante', 1140, { str:37 }, ['beni'], 'Para cuarenta comensales y un rival.'),
  baston_chotis:EQ('weapon', 'Bastón de chotis', 1200, { str:33, luck:6 }, ['nico'], 'Se baila sobre una baldosa y se pega desde ella.'),
  mesa_mezclas:EQ('weapon', 'Mesa de mezclas', 1260, { str:28, int:10 }, ['vera'], 'Ocho canales de dolor.'),
  portatil:   EQ('weapon', 'Portátil de 17 pulgadas', 1380, { str:18, int:24 }, ['leandro'], 'Pesa como un ladrillo. Tiene sus macros.'),
  garrote:    EQ('weapon', 'Garrote del Madroño', 2700, { str:48 }, ['nico','beni'], 'Tallado del árbol del escudo. O eso dicen.'),
  batuta:     EQ('weapon', 'Batuta de oro', 2700, { str:30, int:34 }, ['leandro','vera'], 'Dirige la orquesta y el combate.'),
  // armaduras
  sudadera:   EQ('armor', 'Sudadera con capucha', 25, { def:4 }, null, 'Abriga y esconde las ojeras.'),
  traje:      EQ('armor', 'Traje de reuniones', 50, { def:5, int:1 }, ['leandro','nico'], 'Para presentar los números.'),
  chupa:      EQ('armor', 'Chupa de cuero', 160, { def:9 }, null, 'De la Movida. Huele a la Movida.'),
  chaleco:    EQ('armor', 'Chaleco reflectante', 380, { def:14 }, ['nico','beni','vera'], 'Te ven venir, pero no te tocan.'),
  abrigo:     EQ('armor', 'Abrigo de paño', 450, { def:12, int:4 }, ['leandro','vera','nico'], 'Elegancia de calle Serrano.'),
  peto_obra:  EQ('armor', 'Peto de obra', 600, { def:22 }, ['beni','nico'], 'Con su cinta de medir y todo.'),
  capa:       EQ('armor', 'Capa madrileña', 690, { def:18, agi:5 }, null, 'Pesa, pero da un porte...'),
  chaleco_atrezo:EQ('armor', 'Chaleco antibalas de atrezo', 1500, { def:32 }, ['beni','nico'], 'De una serie de policías. Funciona.'),
  traje_luces:EQ('armor', 'Traje de luces de verbena', 1560, { def:27, agi:6, int:4 }, ['vera','leandro','nico'], 'Brilla y protege.'),
  // escudos
  tapa_cubo:  EQ('shield', 'Tapa de cubo', 50, { def:3 }, ['nico','beni'], 'Del portal de enfrente.'),
  carpeta:    EQ('shield', 'Carpeta de anillas', 120, { def:3, int:2 }, ['leandro','vera'], 'Llena de facturas. Paran todo.'),
  bandeja:    EQ('shield', 'Bandeja de camarero', 190, { def:6 }, ['nico','beni','vera'], 'Aguanta cañas y golpes.'),
  senal_stop: EQ('shield', 'Señal de stop', 650, { def:11 }, ['beni','nico'], 'Literalmente: stop.'),
  tabla_planchar:EQ('shield', 'Tabla de planchar', 430, { def:9, agi:2 }, ['vera','nico','leandro'], 'Plegable y sorprendente.'),
  escudo_anti:EQ('shield', 'Escudo de atrezo', 1260, { def:18 }, ['beni','nico'], 'Pintado a mano para un rodaje.'),
  // cascos
  gorra:      EQ('helmet', 'Gorra del barrio', 35, { def:2 }, null, 'Hacia atrás, por favor.'),
  casco_bici: EQ('helmet', 'Casco de bici', 170, { def:5 }, null, 'Del carril bici de la Castellana.'),
  boina:      EQ('helmet', 'Boina de abuelo', 480, { def:6, int:3 }, ['leandro','vera','nico'], 'Da sabiduría. Y calor.'),
  casco_obra: EQ('helmet', 'Casco de obra', 560, { def:9 }, ['beni','nico'], 'Homologado y amarillo.'),
  casco_moto: EQ('helmet', 'Casco de moto', 1020, { def:14 }, ['beni','nico','vera'], 'Integral. No oyes nada.'),
  // accesorios
  llavero:    EQ('acc', 'Llavero del oso', 140, { luck:6 }, null, 'Trae suerte. Dicen.'),
  pulsera:    EQ('acc', 'Pulsera de fiestas', 280, { agi:5 }, null, 'De un festival cualquiera. No se la quita.'),
  gafas_sol:  EQ('acc', 'Gafas de sol de mercadillo', 520, { int:5, luck:3 }, null, 'Ves menos, piensas más.'),
  rosario:    EQ('acc', 'Rosario de la abuela', 780, { def:3, ward:['sleep','conf'] }, null, 'Protege del sueño y de la confusión.'),
  amuleto:    EQ('acc', 'Amuleto del Madroño', 900, { def:6, luck:6 }, null, 'Un oso diminuto que te cuida.'),
  reloj:      EQ('acc', 'Reloj de bolsillo', 960, { agi:12 }, null, 'Siempre llegas antes.'),
  // recompensas de misiones y equipo de los capítulos 7-9
  favor_alba:EQ('acc', 'Vale por un favor de Alba', 60, { luck:3 }, null, 'Firmado y sellado. Vale para un Acta gratis.'),
  llavero_maestro:EQ('acc', 'Llavero Maestro', 900, { agi:10, luck:4 }, null, 'Abre las 40 puertas. Y alguna más.'),
  as_manga:   EQ('acc', 'As en la Manga', 1200, { luck:16, str:4 }, null, 'Siempre hay uno. Mei no dice de dónde sale.'),
  zapatillas_rotatorias:EQ('acc', 'Zapatillas Rotatorias', 1400, { agi:16 }, null, 'Ganaron la carrera del Retiro. Solas.'),
  gafas_revision:EQ('acc', 'Gafas de Revisión', 1500, { int:6, ward:['conf'] }, null, 'Revisadas tres veces. No hay quien te líe.'),
  poliza_dudosa:EQ('acc', 'Póliza Dudosa', 1600, { def:10, ward:['poison'] }, null, 'Cubre el veneno. Lo demás, letra pequeña.'),
  preferentes:EQ('acc', 'Bonos Milagro de Rufo', 1800, { luck:20, def:-4 }, null, 'Rentan muchísimo. Hasta que no.'),
  pase_vip:   EQ('acc', 'Pase VIP', 2200, { luck:10, agi:10 }, null, 'Entras a todas partes sin cola. Hasta a la Torre.'),
  pijama_legendario:EQ('armor', 'Pijama Legendario', 2600, { def:34, ward:['sleep'] }, null, 'De franela de Valdecaldera. Ni el Vecino del Silencio te duerme.'),
  abanico_jade:EQ('weapon', 'Abanico Dorado', 2400, { str:28, int:30 }, ['vera','soraya'], 'De la Puerta de Oriente. Corta el aire y lo demás.'),
  martillo_arquitecto:EQ('weapon', 'Martillo del Arquitecto', 3000, { str:52 }, ['beni'], 'Termina villas. Casi.'),
  cana_infinita:{ name:'Caña Infinita', kind:'heal', amount:400, price:300, desc:'Recupera 400 PV. Siempre queda un culín.' },
  farola_castiza:EQ('weapon', 'Farola castiza', 5200, { str:64 }, ['nico','beni'], 'Arrancada con cariño de la calle Mayor.'),
  tablet_oro: EQ('weapon', 'Tableta de oro', 5200, { str:24, int:44 }, ['leandro'], 'La hoja de cálculo definitiva.'),
  cascos_oro: EQ('weapon', 'Cascos de oro', 5200, { str:40, int:42 }, ['vera'], 'Suenan a gloria y a reguetón del bueno.'),
  capa_chulapo:EQ('armor', 'Capa de chulapo', 4800, { def:42, agi:6 }, null, 'De gala, para la Torre y para la verbena.'),
  tapa_alcantarilla:EQ('shield', 'Tapa de alcantarilla del Kilómetro Cero', 3800, { def:26 }, ['beni','nico'], 'Con el escudo de Madrid en relieve.'),
  parpusa:    EQ('helmet', 'Parpusa', 3200, { def:20, luck:4 }, null, 'La gorra chulapa. Nadie te tose.'),
};
