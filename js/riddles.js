(function (root) {
  const LG = root.LG;

  LG.riddles = [
    {
      id: 'library', kind: 'Lateral', title: 'Las estanterías vacías',
      prompt: 'Una bibliotecaria llega una mañana y descubre que todos los libros están prestados y ninguno ha sido devuelto. Está encantada. ¿Por qué?',
      hints: ['No esperaba que los libros volvieran a este edificio.', 'Algo estaba a punto de pasarle a la propia biblioteca.', 'Trasladar miles de libros cuesta mucho dinero.'],
      answer: 'La biblioteca se mudaba a un edificio nuevo. En lugar de pagar una mudanza, el pueblo invitó a todo el mundo a llevarse tantos libros como pudiera y devolverlos en la nueva sede.',
    },
    {
      id: 'trophy', kind: 'Lateral', title: 'La campeona generosa',
      prompt: 'En todas las partidas del torneo, una ajedrecista entregó a propósito todas y cada una de sus piezas. Se fue a casa con el trofeo de campeona.',
      hints: ['Ni ella ni sus rivales jugaban mal.', 'Piensa en qué significaba «ganar» en ese torneo concreto.'],
      answer: 'Era un torneo de «ajedrez suicida» (antiajedrez), una variante en la que gana quien se queda antes sin piezas.',
    },
    {
      id: 'sign', kind: 'Lateral', title: 'El cartel al revés',
      prompt: 'Una tendera colgó su cartel nuevo boca abajo a propósito. En una semana, sus clientes se habían duplicado.',
      hints: ['Nadie compraba porque le gustara el cartel.', 'A la gente le encanta señalar un error.'],
      answer: 'Los transeúntes entraban a avisarle de que el cartel estaba al revés y, ya dentro, muchos acababan comprando algo.',
    },
    {
      id: 'concert', kind: 'Lateral', title: 'La ovación silenciosa',
      prompt: 'Una pianista salió al escenario, se sentó al piano e interpretó una obra célebre ante una sala llena. No tocó ni una sola tecla y el público la ovacionó en pie.',
      hints: ['Interpretó la obra exactamente como está escrita.', 'La obra existe y se compuso en 1952.'],
      answer: 'Interpretó 4′33″ de John Cage, una pieza en la que el intérprete no toca nada durante cuatro minutos y treinta y tres segundos. La «música» es el sonido ambiente de la sala.',
    },
    {
      id: 'pool', kind: 'Lateral', title: 'El salto en seco',
      prompt: 'Un niño se tira de cabeza a una piscina llena hasta el borde. Sale sin un rasguño y completamente seco.',
      hints: ['Nada le protegía del agua.', '¿Quién ha dicho que la piscina estuviera llena de agua?'],
      answer: 'Era una piscina de bolas, llena hasta el borde de bolas de plástico.',
    },
    {
      id: 'vase', kind: 'Lateral', title: 'El jarrón carísimo',
      prompt: 'Una anticuaria puso un jarrón a 50 € y nadie lo miró en meses. Cambió la etiqueta a 500 € y se vendió esa misma tarde. El jarrón no había cambiado en absoluto.',
      hints: ['No engañó al comprador sobre el jarrón.', '¿Qué te dice un precio cuando no sabes juzgar la calidad?'],
      answer: 'Los compradores interpretan el precio como señal de calidad. A 50 € parecía un trasto; a 500 €, una antigüedad seria que merecía la pena.',
    },
    {
      id: 'blackout', kind: 'Lateral', title: 'Leer a oscuras',
      prompt: 'Durante un apagón en toda la ciudad, una mujer terminó el último capítulo de su novela en plena oscuridad, antes de que nadie en el edificio encontrara una vela.',
      hints: ['No necesitaba ninguna luz.', 'Sus ojos no tuvieron nada que ver.'],
      answer: 'Era ciega y estaba leyendo una edición en braille con las yemas de los dedos.',
    },
    {
      id: 'switches', kind: 'Lateral', title: 'Un solo viaje arriba',
      prompt: 'Hay tres interruptores al pie de una escalera. Uno enciende una lámpara en una habitación cerrada del piso de arriba; desde abajo no la ves. Puedes tocar los interruptores cuanto quieras, pero solo puedes subir una vez. ¿Cómo sabes cuál es?',
      hints: ['Una lámpara te dice más que «encendida» o «apagada».', 'El tacto puede decirte algo que los ojos no.'],
      answer: 'Enciende el 1 unos minutos, apágalo y enciende el 2. Sube: si la lámpara está encendida es el 2; si está apagada pero caliente, el 1; si está apagada y fría, el 3.',
    },
    {
      id: 'guards', kind: 'Deducción', title: 'Tres guardias',
      prompt: 'Cada uno de tres guardias (A, B y C) dice siempre la verdad o miente siempre. A dice: «B y C son del mismo tipo». B dice: «A es un mentiroso». ¿Qué puedes asegurar sobre C?',
      hints: ['Supón que A dice la verdad y sigue las consecuencias.', 'Ahora supón que A miente. ¿Coinciden las dos ramas en algo?'],
      answer: 'C miente. Si A dice la verdad, B miente (llamó mentiroso a A), así que C es como B: mentiroso. Si A miente, B dice la verdad y, como la frase de A es falsa, C es distinto de B: mentiroso otra vez.',
    },
    {
      id: 'coins', kind: 'Deducción', title: 'La moneda pesada',
      prompt: 'Tienes nueve monedas idénticas a la vista. Una pesa un poco más. Usando una balanza de platillos solo dos veces, ¿cómo la encuentras?',
      hints: ['Cada pesada tiene tres resultados posibles, no dos.', 'Divide en tres grupos de tres.'],
      answer: 'Pesa tres contra tres. Si un lado pesa más, la moneda está ahí; si equilibran, está entre las tres restantes. Luego pesa una contra una de ese grupo: la más pesada, o la que quedó fuera si equilibran.',
    },
    {
      id: 'fuses', kind: 'Deducción', title: 'Dos mechas irregulares',
      prompt: 'Tienes dos mechas. Cada una tarda exactamente 60 minutos en arder, pero de forma irregular (la mitad de una puede tardar 10 minutos y el resto 50). Con un mechero, ¿cómo mides exactamente 45 minutos?',
      hints: ['Encender una mecha por los dos extremos reduce su tiempo a la mitad.', 'Puedes encender el otro extremo de la segunda mecha en un momento clave.'],
      answer: 'Enciende la mecha A por los dos extremos y la B por uno. A se consume en 30 minutos. En ese instante enciende el otro extremo de B: sus 30 minutos restantes pasan a ser 15. Total: 45.',
    },
    {
      id: 'bridge', kind: 'Deducción', title: 'El puente nocturno',
      prompt: 'Cuatro excursionistas deben cruzar de noche un puente desvencijado con una sola linterna. Como mucho cruzan dos a la vez, y quien cruza necesita la linterna. Tardan 1, 2, 5 y 10 minutos; una pareja va al ritmo del más lento. ¿Cuál es el tiempo total mínimo?',
      hints: ['Mandar siempre de vuelta al más rápido no es lo óptimo.', 'Deja que los dos más lentos crucen juntos.'],
      answer: '17 minutos: cruzan 1 y 2 (2), vuelve 1 (1), cruzan 5 y 10 (10), vuelve 2 (2), cruzan 1 y 2 (2).',
    },
    {
      id: 'digits', kind: 'Deducción', title: 'El código descendente',
      prompt: 'Un candado de tres cifras tiene los dígitos en orden estrictamente decreciente. Suman 15 y multiplicados dan 48. ¿Cuál es el código?',
      hints: ['Enumera las formas de escribir 48 como producto de tres cifras distintas.', 'Solo una de ellas suma 15.'],
      answer: '861. Los tríos con producto 48 son {8,6,1}, {8,3,2} y {6,4,2}; solo 8+6+1 = 15.',
    },
    {
      id: 'cube', kind: 'Deducción', title: 'El cubo pintado',
      prompt: 'Un cubo de 3×3×3 se pinta de rojo por fuera y luego se corta en 27 cubitos. ¿Cuántos cubitos tienen exactamente dos caras rojas?',
      hints: ['Las esquinas tienen tres caras pintadas; los centros de cara, una.', 'Cuenta las aristas de un cubo.'],
      answer: '12, uno en el centro de cada una de las 12 aristas. (Las 8 esquinas tienen tres caras, los 6 centros una y el cubito oculto ninguna).',
    },
    {
      id: 'jugs', kind: 'Deducción', title: 'Cuatro litros',
      prompt: 'Tienes una jarra de 3 litros, otra de 5 y un grifo. Ninguna tiene marcas. ¿Cómo mides exactamente 4 litros?',
      hints: ['Prueba a llenar primero la de 5.', '¿Qué queda en la de 5 después de completar la de 3?'],
      answer: 'Llena la de 5 y vierte en la de 3 (quedan 2 en la de 5). Vacía la de 3 y echa esos 2. Llena otra vez la de 5 y completa la de 3 (le falta 1). En la de 5 quedan 4.',
    },
    {
      id: 'trees', kind: 'Deducción', title: 'Las filas del huerto',
      prompt: 'Un jardinero quiere plantar 10 árboles de modo que formen 5 filas rectas con 4 árboles en cada fila. ¿Cómo?',
      hints: ['Las filas tienen que compartir árboles.', 'Piensa en una figura que se dibuja sin levantar el lápiz.'],
      answer: 'Plántalos en los 10 puntos de cruce de una estrella de cinco puntas (pentagrama): cada una de sus 5 líneas pasa por 4 puntos.',
    },
    {
      id: 'candles', kind: 'Deducción', title: 'Las cinco velas',
      prompt: 'Una anfitriona enciende cinco velas idénticas a la vez. Durante la cena, las corrientes de aire las apagan una a una. A la mañana siguiente, ¿cómo sabe cuál se apagó primero?',
      hints: ['Todas empezaron a arder a la vez y al mismo ritmo.'],
      answer: 'La más alta se apagó primero: fue la que menos tiempo ardió.',
    },
    {
      id: 'census', kind: 'Deducción', title: 'El encuestador',
      prompt: 'Un encuestador pregunta a una mujer las edades de sus tres hijos. «Multiplicadas dan 36», dice, «y sumadas dan el número de esta casa». Él mira el número y dice: «No me basta». Ella añade: «La mayor acaba de empezar clases de piano». Él le da las gracias y se va. ¿Qué edades tienen?',
      hints: ['Enumera todos los tríos de enteros cuyo producto es 36, y su suma.', '¿Por qué no bastaba el número de la casa? Dos tríos deben compartir suma.', 'La última pista dice que hay una sola hija mayor.'],
      answer: '2, 2 y 9. Solo {1,6,6} y {2,2,9} comparten suma (13), por eso no bastaba el número. «La mayor» descarta a los gemelos de seis años.',
    },
  ];

  LG.renderRiddles = function (host) {
    const el = LG.el;
    const solved = new Set(LG.store.get('riddles:solved', []));
    const save = () => LG.store.set('riddles:solved', [...solved]);
    let filter = 'Todos';
    const count = el('span', { class: 'count' });
    const list = el('div', { class: 'riddles' });
    const filters = ['Todos', 'Lateral', 'Deducción', 'Sin resolver'].map((f) =>
      el('button', { class: 'seg-btn', onclick: () => { filter = f; draw(); } }, f));

    const cards = LG.riddles.map((r) => {
      let shown = 0;
      const hintList = el('ol', { class: 'hints' });
      const answer = el('div', { class: 'answer', hidden: true }, el('strong', null, 'Solución. '), r.answer);
      const hintBtn = el('button', { class: 'btn ghost', onclick: () => {
        if (shown >= r.hints.length) return;
        hintList.append(el('li', null, r.hints[shown++]));
        sync();
      } });
      const ansBtn = el('button', { class: 'btn ghost', onclick: () => { answer.hidden = !answer.hidden; sync(); } });
      const doneBtn = el('button', { class: 'btn', onclick: () => {
        solved.has(r.id) ? solved.delete(r.id) : solved.add(r.id);
        save(); sync(); draw();
      } });
      const card = el('article', { class: 'riddle' },
        el('div', { class: 'riddle-head' }, el('span', { class: 'tag ' + (r.kind === 'Lateral' ? 'lateral' : 'deduction') }, r.kind), el('h3', null, r.title)),
        el('p', { class: 'prompt' }, r.prompt),
        hintList, answer,
        el('div', { class: 'riddle-actions' }, hintBtn, ansBtn, doneBtn));
      function sync() {
        hintBtn.textContent = shown < r.hints.length ? `Pista ${shown + 1} de ${r.hints.length}` : 'No hay más pistas';
        hintBtn.disabled = shown >= r.hints.length;
        ansBtn.textContent = answer.hidden ? 'Ver solución' : 'Ocultar solución';
        doneBtn.textContent = solved.has(r.id) ? '✓ Resuelto' : 'Lo he resuelto';
        doneBtn.classList.toggle('primary', !solved.has(r.id));
        card.classList.toggle('is-solved', solved.has(r.id));
      }
      sync();
      return { r, card };
    });

    function draw() {
      filters.forEach((b) => b.classList.toggle('on', b.textContent === filter));
      list.replaceChildren(...cards
        .filter(({ r }) => filter === 'Todos' || r.kind === filter || (filter === 'Sin resolver' && !solved.has(r.id)))
        .map((c) => c.card));
      count.textContent = `${solved.size} de ${LG.riddles.length} resueltos`;
    }

    host.append(
      el('div', { class: 'riddle-intro' },
        el('p', null, 'Los acertijos laterales premian cuestionar lo que das por supuesto; los de deducción, razonar paso a paso. Inténtalo de verdad antes de pedir una pista. Cada acertijo resuelto da 15 XP.'),
        el('div', { class: 'riddle-bar' }, el('div', { class: 'seg' }, filters), count)),
      list);
    draw();
  };
})(typeof window !== 'undefined' ? window : globalThis);
