(() => {
  const {
    ROTAS,
    porId,
    doisDigitos,
    formatarDuracao,
    obterHorarioBase,
    mostrarNotificacao,
    iniciarCabecalho,
  } = window.App;

  const tiposSala = {
    I: { nome: 'Individual', andar: 3, cota: 'individual' },
    G: { nome: 'Grupo', andar: 3, cota: 'grupo' },
    M: { nome: 'Grupo Multimídia', andar: 2, cota: 'grupo' },
  };

  const cotas = [
    { id: 'individual', nome: 'Salas individuais', limite: 120 },
    { id: 'grupo', nome: 'Grupo e multimídia', limite: 180 },
  ];

  const situacoesReserva = {
    confirmada: { nome: 'Confirmada', icone: 'relogio', tom: 'reservada' },
    aguardando: { nome: 'Aguardando retirada', icone: 'chave', tom: 'reservada' },
    esgotada: { nome: 'Prazo de retirada encerrado', icone: 'alerta', tom: 'ocupada' },
    emUso: { nome: 'Em uso', icone: 'chave', tom: 'ocupada' },
    encerrada: { nome: 'Encerrada', icone: 'confirmado', tom: 'livre' },
    cancelada: { nome: 'Cancelada', icone: 'cancelado', tom: 'bloqueada' },
    naoCompareceu: { nome: 'Não compareceu', icone: 'alerta', tom: 'bloqueada' },
  };

  const desenhosIcones = {
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    confirmado: '<path d="M5 12l5 5 9-10"/>',
    cancelado: '<path d="M6 6l12 12M18 6L6 18"/>',
    informacao: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/>',
  };

  const diasRelativos = ['Hoje', 'Ontem', 'Anteontem'];
  const minutosTolerancia = 15;

  let reservas;
  let horarioBase;
  let instanteInicial;
  let abaAtual = 'atuais';
  let reservaParaCancelar = null;

  /* ----- Utilidades ----- */
  const formatarHora = (minutos) =>
    doisDigitos(Math.floor(minutos / 60) % 24) + ':' + doisDigitos(Math.floor(minutos % 60));

  function criarIcone(nome, tamanho = 14) {
    return (
      '<svg width="' +
      tamanho +
      '" height="' +
      tamanho +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      desenhosIcones[nome] +
      '</svg>'
    );
  }

  /* ----- Dados e regras ----- */
  const minutosAgora = () => horarioBase.minutos + (Date.now() - instanteInicial) / 60000;

  function iniciar() {
    horarioBase = obterHorarioBase();
    instanteInicial = Date.now();

    const abertura = horarioBase.diaSemana === 6 ? 540 : 420;
    const limite = horarioBase.diaSemana === 6 ? 720 : 1320;
    const horaAtual = Math.floor(horarioBase.minutos / 60) * 60;
    const horaValida = (minutos) => Math.max(abertura, Math.min(limite - 60, minutos));

    const inicioAtual = horaValida(horaAtual);
    const proximoInicio = horaValida(horaAtual + 120);

    const criar = (codigo, sala, situacao, diasAtras, inicio, fim) => ({
      codigo,
      sala,
      situacao,
      diasAtras,
      inicio,
      fim,
    });

    reservas = [
      criar('R-4189', 'I07', 'emUso', 0, inicioAtual, inicioAtual + 60),
      criar('R-4188', 'M01', 'aguardando', 0, inicioAtual, inicioAtual + 60),
      criar('R-4190', 'G04', 'aguardando', 0, proximoInicio, proximoInicio + 60),
      criar('R-4151', 'G09', 'naoCompareceu', 1, 1080, 1200),
      criar('R-4120', 'I03', 'encerrada', 1, 840, 960),
      criar('R-4102', 'G01', 'encerrada', 2, 600, 720),
      criar('R-4098', 'I11', 'cancelada', 2, 540, 600),
    ];

    porId('aviso-simulacao').hidden = !horarioBase.simulado;
    if (horarioBase.simulado) {
      porId('aviso-simulacao').innerHTML =
        criarIcone('informacao', 18) +
        '<span>Fora do expediente ou modo de demonstração: usando um horário simulado (terça, 15:05).</span>';
    }
    renderizar();
  }

  /* A primeira letra do código da sala indica o tipo (I, G ou M) */
  const tipoDaSala = (sala) => tiposSala[sala[0]];

  function situacaoAtual(reserva) {
    if (reserva.situacao !== 'aguardando' || reserva.diasAtras) return reserva.situacao;
    const agora = minutosAgora();
    if (agora < reserva.inicio) return 'confirmada';
    return agora <= reserva.inicio + minutosTolerancia ? 'aguardando' : 'esgotada';
  }

  const estaAtiva = (reserva) =>
    ['confirmada', 'aguardando', 'esgotada', 'emUso'].includes(situacaoAtual(reserva));

  /* ----- Renderização ----- */
  function criarCartaoReserva(reserva) {
    const chave = situacaoAtual(reserva);
    const situacao = situacoesReserva[chave];
    const tipo = tipoDaSala(reserva.sala);
    let detalhe = '';

    if (chave === 'confirmada') {
      detalhe = 'Retire a chave no balcão a partir das ' + formatarHora(reserva.inicio) + '.';
    }
    if (chave === 'aguardando') {
      detalhe =
        'Retire a chave no balcão em até ' +
        Math.max(1, Math.ceil(reserva.inicio + minutosTolerancia - minutosAgora())) +
        ' min.';
    }
    if (chave === 'esgotada') detalhe = 'O prazo de 15 minutos passou. Procure o balcão.';
    if (chave === 'emUso') detalhe = 'Termina às ' + formatarHora(reserva.fim) + '.';

    const podeCancelar = chave === 'confirmada' || chave === 'aguardando';
    const botao = podeCancelar
      ? '<button class="botao-cancelar" type="button" data-codigo="' +
        reserva.codigo +
        '" aria-label="Cancelar reserva ' +
        reserva.codigo +
        '">Cancelar reserva</button>'
      : '';

    return (
      '<article class="reserva">' +
      '<div class="selo-sala" aria-hidden="true">' +
      reserva.sala +
      '<small>' +
      tipo.andar +
      'º andar</small></div>' +
      '<div><h3>Sala ' +
      reserva.sala +
      ' · ' +
      tipo.nome +
      '</h3>' +
      '<p class="dados-reserva">' +
      diasRelativos[reserva.diasAtras] +
      ' · ' +
      formatarHora(reserva.inicio) +
      ' – ' +
      formatarHora(reserva.fim) +
      ' · ' +
      reserva.codigo +
      '</p>' +
      '<span class="etiqueta tom-' +
      situacao.tom +
      '">' +
      criarIcone(situacao.icone) +
      situacao.nome +
      '</span>' +
      (detalhe ? '<span class="detalhe-reserva">' + detalhe + '</span>' : '') +
      '</div>' +
      '<div>' +
      botao +
      '</div></article>'
    );
  }

  function criarListaVazia() {
    const texto =
      abaAtual === 'atuais'
        ? 'Você não tem reservas em andamento ou próximas.'
        : 'Nenhuma reserva no histórico.';
    const botao =
      abaAtual === 'atuais'
        ? '<a class="botao-principal" href="' + ROTAS.fazerReserva + '">Fazer reserva</a>'
        : '';
    return '<div class="lista-vazia"><p>' + texto + '</p>' + botao + '</div>';
  }

  function renderizarReservas() {
    const atuais = reservas.filter(estaAtiva).sort((a, b) => a.inicio - b.inicio);
    const historico = reservas
      .filter((reserva) => !estaAtiva(reserva))
      .sort((a, b) => a.diasAtras - b.diasAtras || b.inicio - a.inicio);

    porId('aba-atuais').textContent = 'Em andamento e próximas (' + atuais.length + ')';
    porId('aba-historico').textContent = 'Histórico (' + historico.length + ')';
    porId('aba-atuais').setAttribute('aria-selected', String(abaAtual === 'atuais'));
    porId('aba-historico').setAttribute('aria-selected', String(abaAtual === 'historico'));

    const lista = abaAtual === 'atuais' ? atuais : historico;
    porId('lista-reservas').innerHTML = lista.length
      ? lista.map(criarCartaoReserva).join('')
      : criarListaVazia();
  }

  function renderizarLimites() {
    porId('limites').innerHTML = cotas
      .map((cota) => {
        const usado = reservas
          .filter(
            (reserva) =>
              reserva.diasAtras === 0 && !['cancelada', 'naoCompareceu'].includes(reserva.situacao),
          )
          .filter((reserva) => tipoDaSala(reserva.sala).cota === cota.id)
          .reduce((total, reserva) => total + reserva.fim - reserva.inicio, 0);
        const percentual = Math.min(100, (usado / cota.limite) * 100);
        const saldo =
          usado >= cota.limite
            ? 'Limite diário atingido'
            : 'Saldo: ' + formatarDuracao(cota.limite - usado);
        return (
          '<div class="limite"><div class="limite-cabecalho"><b>' +
          cota.nome +
          '</b><span>' +
          formatarDuracao(usado) +
          ' de ' +
          formatarDuracao(cota.limite) +
          '</span></div>' +
          '<div class="barra"><i style="width:' +
          percentual +
          '%"></i></div>' +
          '<p class="texto-ajuda margem-superior-pequena">' +
          saldo +
          '</p></div>'
        );
      })
      .join('');
  }

  function renderizarAdvertencias() {
    const faltas = reservas.filter((reserva) => reserva.situacao === 'naoCompareceu');
    if (!faltas.length) {
      porId('lista-advertencias').innerHTML =
        '<div class="sem-advertencias">' +
        criarIcone('confirmado', 18) +
        'Nenhuma advertência registrada.</div>';
      return;
    }
    porId('lista-advertencias').innerHTML =
      faltas
        .map(
          (reserva) =>
            '<div class="advertencia">' +
            criarIcone('alerta', 18) +
            '<span><b>Não comparecimento</b>Reserva ' +
            reserva.codigo +
            ' · sala ' +
            reserva.sala +
            ' · ' +
            diasRelativos[reserva.diasAtras].toLowerCase() +
            '.</span></div>',
        )
        .join('') +
      '<p class="texto-ajuda">Para evitar advertências, cancele as reservas que não for usar.</p>';
  }

  function renderizar() {
    renderizarReservas();
    renderizarLimites();
    renderizarAdvertencias();
  }

  /* ----- Eventos ----- */
  const { definirMenuPerfil } = iniciarCabecalho();

  function aoClicarEmBotao(idContainer, tratar) {
    porId(idContainer).addEventListener('click', (evento) => {
      const botao = evento.target.closest('button');
      if (botao) tratar(botao);
    });
  }

  aoClicarEmBotao('abas', (botao) => {
    abaAtual = botao.dataset.aba;
    renderizar();
    const lista = porId('lista-reservas');
    lista.classList.remove('surgir');
    void lista.offsetWidth;
    lista.classList.add('surgir');
  });

  aoClicarEmBotao('lista-reservas', (botao) => {
    if (!botao.dataset.codigo) return;
    reservaParaCancelar = reservas.find((reserva) => reserva.codigo === botao.dataset.codigo);
    const { codigo, sala, inicio, fim } = reservaParaCancelar;
    porId('texto-dialogo').textContent =
      'Reserva ' +
      codigo +
      ', sala ' +
      sala +
      ', hoje das ' +
      formatarHora(inicio) +
      ' às ' +
      formatarHora(fim) +
      '. A sala será liberada e o saldo diário volta para você.';
    porId('dialogo-cancelamento').showModal();
  });

  porId('botao-manter').addEventListener('click', () => {
    porId('dialogo-cancelamento').close();
    reservaParaCancelar = null;
  });

  porId('botao-confirmar-cancelamento').addEventListener('click', () => {
    if (reservaParaCancelar) {
      reservaParaCancelar.situacao = 'cancelada';
      mostrarNotificacao('Reserva ' + reservaParaCancelar.codigo + ' cancelada.');
    }
    reservaParaCancelar = null;
    porId('dialogo-cancelamento').close();
    renderizar();
  });

  porId('botao-advertencias').addEventListener('click', () => {
    definirMenuPerfil(false);
    porId('cartao-advertencias').scrollIntoView({ behavior: 'smooth', block: 'center' });
    porId('cartao-advertencias').focus({ preventScroll: true });
  });

  window.addEventListener('hashchange', iniciar);
  setInterval(renderizar, 30000);

  iniciar();
  if (location.hash === '#advertencias') {
    porId('cartao-advertencias').scrollIntoView();
  }
})();
