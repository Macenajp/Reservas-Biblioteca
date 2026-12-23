(() => {
  const { porId, doisDigitos, criarLinkReserva, mostrarNotificacao, iniciarCabecalho } = window.App;

  const tiposSala = {
    I: {
      nome: 'Individual',
      capacidade: '1 a 2 pessoas',
      andar: 3,
      descricao: '3º andar · 1 a 2 pessoas',
      mapa: 'LOLLRLOLBLLOLRLOLL',
    },
    G: {
      nome: 'Grupo',
      capacidade: '6 a 10 pessoas (mín. 3)',
      andar: 3,
      descricao: '3º andar · mín. 3 (6 a 10)',
      mapa: 'LLOLRLLOLOLBLROL',
    },
    M: {
      nome: 'Grupo Multimídia',
      capacidade: 'mín. 3 pessoas',
      andar: 2,
      descricao: '2º andar · mín. 3 pessoas',
      mapa: 'LLL',
    },
  };

  /* Letras usadas no mapa inicial: L = livre, O = ocupada, R = reservada, B = bloqueada */
  const situacaoPorLetra = { L: 'livre', O: 'ocupada', R: 'reservada', B: 'bloqueada' };
  const nomesSituacao = {
    livre: 'Livre',
    ocupada: 'Ocupada',
    reservada: 'Reservada',
    bloqueada: 'Bloqueada',
  };

  const circulo = '<circle cx="12" cy="12" r="9"/>';
  const iconesStatus = {
    livre: '<path d="M5 12l5 5 9-10"/>',
    ocupada: '<path d="M6 6l12 12M18 6L6 18"/>',
    reservada: circulo + '<path d="M12 7v5l3 2"/>',
    bloqueada: circulo + '<path d="M5 5l14 14"/>',
    fechada: '<path d="M7 12h10"/>',
  };

  const salas = Object.keys(tiposSala).flatMap((tipo) =>
    tiposSala[tipo].mapa.split('').map((letra, indice) => ({
      id: idSala(tipo, indice + 1),
      tipo,
      situacao: situacaoPorLetra[letra],
      indice,
    })),
  );

  /* Quantidade extra de salas livres simulada para cada hora seguinte */
  const acrescimoPorHora = [0, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14];

  let filtroTipo = null;
  let andarAtual = 3;
  let segundosDesdeAtualizacao = 30;
  let salaComDica = null;

  /* ----- Utilidades ----- */
  function idSala(tipo, numero) {
    return tipo + doisDigitos(numero);
  }

  const formatarHora = (hora) => doisDigitos(hora) + ':00';
  const buscarSala = (id) => salas.find((sala) => sala.id === id);
  const salasDoTipo = (tipo) => salas.filter((sala) => !tipo || sala.tipo === tipo);
  const totalLivres = (tipo) =>
    salasDoTipo(tipo).filter((sala) => sala.situacao === 'livre').length;

  function criarIcone(nome, tamanho = 14) {
    return (
      '<svg width="' +
      tamanho +
      '" height="' +
      tamanho +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      iconesStatus[nome] +
      '</svg>'
    );
  }

  /* ----- Horário de funcionamento (fuso de Brasília) ----- */
  function horarioAtual() {
    /* #demo fixa o relógio em uma terça-feira às 15:05 */
    if (location.hash === '#demo') return { diaSemana: 2, hora: 15, minuto: 5 };
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
    return {
      diaSemana: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(valores.weekday),
      hora: Number(valores.hour) % 24,
      minuto: Number(valores.minute),
    };
  }

  function obterExpediente({ diaSemana, hora, minuto }) {
    const minutos = hora * 60 + minuto;
    const diaUtil = diaSemana >= 1 && diaSemana <= 5;
    const sabado = diaSemana === 6;
    const aberta =
      (diaUtil && minutos >= 420 && minutos <= 1375) ||
      (sabado && minutos >= 540 && minutos <= 775);
    return { aberta, ultimaHoraReserva: diaUtil ? 22 : 12 };
  }

  const proximaHoraCheia = ({ hora, minuto }) => (minuto > 0 ? hora + 1 : hora);

  function textoProximaAbertura({ diaSemana, hora, minuto }) {
    const nomesDias = [
      'domingo',
      'segunda-feira',
      'terça-feira',
      'quarta-feira',
      'quinta-feira',
      'sexta-feira',
      'sábado',
    ];
    for (let adiante = 0; adiante < 8; adiante++) {
      const dia = (diaSemana + adiante) % 7;
      let abertura = 0;
      if (dia >= 1 && dia <= 5) abertura = 420;
      if (dia === 6) abertura = 540;
      if (abertura && (adiante > 0 || hora * 60 + minuto < abertura)) {
        const quando = ['hoje', 'amanhã'][adiante] || nomesDias[dia];
        return quando + ' às ' + formatarHora(abertura / 60);
      }
    }
    return 'segunda-feira às 07:00';
  }

  /* ----- Filtros ----- */
  function renderizarFiltros() {
    const fechada = !obterExpediente(horarioAtual()).aberta;
    porId('resumo-livres').innerHTML = fechada
      ? '<b>Fechada agora</b> · salas indisponíveis'
      : '<b>' + totalLivres() + ' de ' + salas.length + '</b> livres';

    porId('filtros-tipo').innerHTML = Object.entries(tiposSala)
      .map(
        ([chave, tipo]) =>
          '<button class="opcao-tipo" type="button" data-tipo="' +
          chave +
          '" aria-pressed="' +
          (filtroTipo === chave) +
          '">' +
          '<span class="nome-tipo">' +
          tipo.nome +
          criarIcone('livre', 16) +
          '</span>' +
          '<span class="salas-disponiveis">' +
          (fechada
            ? 'Fechada agora'
            : totalLivres(chave) + ' de ' + salasDoTipo(chave).length + ' livres') +
          '</span>' +
          '<span class="descricao-tipo">' +
          tipo.descricao +
          '</span></button>',
      )
      .join('');

    porId('botao-limpar').hidden = !filtroTipo;
  }

  /* ----- Mapa ----- */
  function criarBotaoSala(id, aberta, horizontal) {
    const sala = buscarSala(id);
    const situacao = aberta ? sala.situacao : 'fechada';
    const classes = ['sala', 'sala-' + situacao];
    if (horizontal) classes.push('horizontal');
    if (filtroTipo && filtroTipo !== sala.tipo) classes.push('esmaecida');
    const rotulo =
      'Sala ' +
      id +
      ', ' +
      tiposSala[sala.tipo].nome +
      ', ' +
      (aberta ? nomesSituacao[situacao] : 'fechada agora');
    return (
      '<button type="button" class="' +
      classes.join(' ') +
      '" data-sala="' +
      id +
      '" aria-label="' +
      rotulo +
      '">' +
      id +
      criarIcone(situacao, 14) +
      '</button>'
    );
  }

  function criarSalas(tipo, primeira, ultima, aberta, horizontal = false) {
    let html = '';
    for (let numero = primeira; numero <= ultima; numero++) {
      html += criarBotaoSala(idSala(tipo, numero), aberta, horizontal);
    }
    return html;
  }

  function criarBlocoCabines(primeira, aberta) {
    const ultima = primeira + 2;
    return (
      '<div class="bloco-cabines" role="group" aria-label="Cabines individuais ' +
      idSala('I', primeira) +
      ' a ' +
      idSala('I', ultima) +
      '">' +
      criarSalas('I', primeira, ultima, aberta) +
      '</div>'
    );
  }

  function criarPlantaTerceiroAndar(aberta) {
    const cabines = (inicios) =>
      inicios.map((primeira) => criarBlocoCabines(primeira, aberta)).join('');
    return (
      '<div class="rolagem-planta"><div class="planta">' +
      '<div class="fileira-superior">' +
      criarSalas('G', 1, 6, aberta) +
      '</div>' +
      '<div class="coluna-superior">' +
      criarSalas('G', 7, 9, aberta, true) +
      '</div>' +
      '<div class="cabines-superiores">' +
      cabines([1, 4, 7]) +
      '</div>' +
      '<div class="centro"><div class="apoio" aria-hidden="true"><span>Apoio</span><span>Apoio</span></div><div class="area-comum" aria-hidden="true"><span>Área de estudo coletivo</span></div></div>' +
      '<div class="cabines-inferiores">' +
      cabines([10, 13, 16]) +
      '</div>' +
      '<div class="coluna-inferior">' +
      criarSalas('G', 10, 12, aberta, true) +
      '</div>' +
      '<div class="fileira-inferior">' +
      criarSalas('G', 13, 16, aberta) +
      '</div>' +
      '</div></div><p class="legenda-planta">Planta esquemática, sem escala. Blocos de 3 cabines são salas individuais; as demais são salas de grupo.</p>'
    );
  }

  function criarPlantaSegundoAndar(aberta) {
    return (
      '<div class="rolagem-planta"><div class="planta segundo-andar"><div class="salas-multimidia">' +
      criarSalas('M', 1, 3, aberta) +
      '</div>' +
      '<div class="area-comum" aria-hidden="true"><span>Corredor · 2º andar</span></div></div></div><p class="legenda-planta">Planta esquemática, sem escala.</p>'
    );
  }

  function renderizarMapa() {
    const agora = horarioAtual();
    const { aberta } = obterExpediente(agora);
    porId('aviso-fechada').hidden = aberta;
    if (!aberta) {
      porId('aviso-fechada').innerHTML =
        criarIcone('fechada', 16) +
        '<span>Biblioteca fechada agora · próximas reservas a partir de ' +
        textoProximaAbertura(agora) +
        '.</span>';
    }
    porId('legenda').innerHTML = !aberta
      ? ''
      : Object.entries(nomesSituacao)
          .map(
            ([chave, nome]) =>
              '<span class="legenda-' +
              chave +
              '">' +
              criarIcone(chave, 13) +
              '<span class="legenda-texto">' +
              nome +
              '</span></span>',
          )
          .join('');
    porId('abas-andar')
      .querySelectorAll('button')
      .forEach((botao) =>
        botao.setAttribute('aria-selected', String(Number(botao.dataset.andar) === andarAtual)),
      );
    const planta =
      andarAtual === 3 ? criarPlantaTerceiroAndar(aberta) : criarPlantaSegundoAndar(aberta);
    porId('mapa-salas').innerHTML =
      planta + '<div class="dica-sala" id="dica-sala" role="tooltip" hidden></div>';
  }

  /* ----- Dica da sala ----- */
  function textoSituacaoSala(sala) {
    const agora = horarioAtual();
    const expediente = obterExpediente(agora);
    if (!expediente.aberta) return 'Biblioteca fechada agora';
    if (sala.situacao === 'livre') return 'Livre agora';
    if (sala.situacao === 'bloqueada') return 'Bloqueada · sem previsão de liberação';
    const liberaAs = Math.min(
      expediente.ultimaHoraReserva,
      proximaHoraCheia(agora) + 1 + (sala.indice % 3),
    );
    return nomesSituacao[sala.situacao] + ' até ' + formatarHora(liberaAs);
  }

  function mostrarDica(botao) {
    const sala = buscarSala(botao.dataset.sala);
    const tipo = tiposSala[sala.tipo];
    const dica = porId('dica-sala');
    dica.innerHTML =
      '<strong>' +
      sala.id +
      ' · ' +
      tipo.nome +
      ' · ' +
      tipo.andar +
      'º andar</strong><br>' +
      textoSituacaoSala(sala) +
      '<br>Capacidade: ' +
      tipo.capacidade;
    dica.hidden = false;
    salaComDica = botao;

    const area = porId('mapa-salas').getBoundingClientRect();
    const alvo = botao.getBoundingClientRect();
    const largura = dica.offsetWidth;
    const centro = alvo.left - area.left + alvo.width / 2;
    let topo = alvo.top - area.top - dica.offsetHeight - 8;
    if (topo < 0) topo = alvo.bottom - area.top + 8;
    dica.style.left = Math.max(largura / 2, Math.min(area.width - largura / 2, centro)) + 'px';
    dica.style.top = topo + 'px';
  }

  function ocultarDica() {
    const dica = porId('dica-sala');
    if (dica) dica.hidden = true;
    salaComDica = null;
  }

  /* ----- Horários e status ----- */
  function criarHorario(hora, posicao, minutosAgora) {
    const intervalo = formatarHora(hora) + '–' + formatarHora(hora + 1);
    const rotulo = '<span class="intervalo">' + intervalo + '</span>';
    if (hora * 60 - minutosAgora < 90) {
      return (
        '<div class="horario repescagem">' +
        rotulo +
        '<span class="vagas">' +
        criarIcone('reservada') +
        'Só balcão / repescagem</span></div>'
      );
    }
    const vagas = Math.min(
      salasDoTipo(filtroTipo).length,
      totalLivres(filtroTipo) + (acrescimoPorHora[posicao] || 14),
    );
    return (
      '<button type="button" class="horario" data-hora="' +
      hora +
      '" data-intervalo="' +
      intervalo +
      '">' +
      rotulo +
      '<span class="vagas">' +
      criarIcone('livre') +
      vagas +
      ' livres</span></button>'
    );
  }

  function renderizarHorarios() {
    const agora = horarioAtual();
    const { aberta, ultimaHoraReserva } = obterExpediente(agora);
    porId('filtro-horarios').textContent = filtroTipo
      ? 'Apenas ' + tiposSala[filtroTipo].nome
      : 'Todos os tipos';
    const primeira = proximaHoraCheia(agora);
    if (!aberta || primeira >= ultimaHoraReserva) {
      porId('horarios').innerHTML =
        '<p class="sem-horarios">Sem horários para reserva hoje. Veja o horário de funcionamento no cartão de status.</p>';
      return;
    }
    let itens = '';
    for (let hora = primeira; hora < ultimaHoraReserva; hora++) {
      itens += criarHorario(hora, hora - primeira, agora.hora * 60 + agora.minuto);
    }
    porId('horarios').innerHTML = '<div class="grade-horarios">' + itens + '</div>';
  }

  function renderizarStatus() {
    const { aberta } = obterExpediente(horarioAtual());
    porId('status-biblioteca').innerHTML =
      '<span class="selo-status ' +
      (aberta ? 'aberta' : 'fechada') +
      '">' +
      (aberta ? criarIcone('livre') + 'Aberta agora' : criarIcone('ocupada') + 'Fechada agora') +
      '</span>';
  }

  function renderizarTudo() {
    renderizarFiltros();
    renderizarMapa();
    renderizarHorarios();
    renderizarStatus();
  }

  function renderizarTempoAtualizacao() {
    const segundos = segundosDesdeAtualizacao;
    porId('tempo-atualizacao').textContent =
      'Atualizado ' +
      (segundos < 60 ? 'há ' + segundos + 's' : 'há ' + Math.floor(segundos / 60) + ' min');
  }

  /* ----- Eventos ----- */
  function aoClicarEmBotao(idContainer, tratar) {
    porId(idContainer).addEventListener('click', (evento) => {
      const botao = evento.target.closest('button');
      if (botao) tratar(botao);
    });
  }

  aoClicarEmBotao('filtros-tipo', (botao) => {
    const { tipo } = botao.dataset;
    filtroTipo = filtroTipo === tipo ? null : tipo;
    if (filtroTipo) andarAtual = tiposSala[filtroTipo].andar;
    renderizarTudo();
  });

  porId('botao-limpar').addEventListener('click', () => {
    filtroTipo = null;
    renderizarTudo();
  });

  aoClicarEmBotao('abas-andar', (botao) => {
    andarAtual = Number(botao.dataset.andar);
    renderizarMapa();
  });

  const mapa = porId('mapa-salas');
  ['mouseover', 'focusin'].forEach((nomeEvento) => {
    mapa.addEventListener(nomeEvento, (evento) => {
      const botao = evento.target.closest('.sala');
      if (botao) mostrarDica(botao);
    });
  });
  mapa.addEventListener('mouseleave', ocultarDica);
  mapa.addEventListener('focusout', ocultarDica);
  aoClicarEmBotao('mapa-salas', (botao) => {
    if (salaComDica === botao && !porId('dica-sala').hidden) ocultarDica();
    else mostrarDica(botao);
  });

  porId('botao-atualizar').addEventListener('click', () => {
    segundosDesdeAtualizacao = 0;
    renderizarTempoAtualizacao();
    renderizarTudo();
    mostrarNotificacao('Disponibilidade atualizada.', 2600);
  });

  /* Redireciona para a tela de reserva preservando o filtro e o horário clicado */
  aoClicarEmBotao('horarios', (botao) => {
    const hora = Number(botao.dataset.hora);
    window.location.href = criarLinkReserva({ tipo: filtroTipo, hora });
  });

  porId('botao-reservar').addEventListener('click', () => {
    window.location.href = criarLinkReserva({ tipo: filtroTipo });
  });

  porId('botao-regras').addEventListener('click', () => porId('dialogo-regras').showModal());
  porId('botao-entendi').addEventListener('click', () => porId('dialogo-regras').close());

  document.addEventListener('click', (evento) => {
    if (!evento.target.closest('#mapa-salas')) ocultarDica();
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') ocultarDica();
  });

  window.addEventListener('hashchange', renderizarTudo);

  setInterval(() => {
    segundosDesdeAtualizacao++;
    renderizarTempoAtualizacao();
  }, 1000);

  setInterval(() => {
    renderizarHorarios();
    renderizarStatus();
  }, 60000);

  iniciarCabecalho();
  renderizarTudo();
  renderizarTempoAtualizacao();
})();
