(() => {
  const {
    porId,
    doisDigitos,
    formatarDuracao,
    obterHorarioBase,
    mostrarNotificacao,
    iniciarCabecalho,
  } = window.App;

  const tiposSala = {
    I: {
      nome: 'Individual',
      andar: 3,
      descricao: '3º andar · 1 a 2 pessoas',
      duracaoMaxima: 120,
      minimo: 1,
      maximo: 2,
      cota: 'individual',
    },
    G: {
      nome: 'Grupo',
      andar: 3,
      descricao: '3º andar · mín. 3 (6 a 10)',
      duracaoMaxima: 180,
      minimo: 3,
      maximo: 10,
      cota: 'grupo',
    },
    M: {
      nome: 'Grupo Multimídia',
      andar: 2,
      descricao: '2º andar · mín. 3 pessoas',
      duracaoMaxima: 180,
      minimo: 3,
      maximo: 10,
      cota: 'grupo',
    },
  };

  /* Situação inicial de cada sala: L = livre, O = ocupada, R = reservada, B = bloqueada */
  const mapaInicial = { I: 'LOLLRLOLBLLOLRLOLL', G: 'LLOLRLLOLOLBLROL', M: 'LLL' };

  /* Capacidades simuladas por sala (maioria das salas de grupo comporta até 6; menos salas comportam 8 ou 10) */
  const capacidadesGrupo = [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 8, 8, 8, 10, 10, 10];
  const capacidadesMultimidia = [6, 8, 10];

  const limitesDiarios = { individual: 120, grupo: 180 };
  const usoInicial = { individual: 60, grupo: 120 };
  
  const icones = {
    confirmado:
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/></svg>',
    alerta:
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>',
  };

  function capacidadeDaSala(tipo, indice) {
    if (tipo === 'I') return 2;
    if (tipo === 'G') return capacidadesGrupo[indice] || 8;
    return capacidadesMultimidia[indice] || 8;
  }

  const salas = Object.keys(tiposSala).flatMap((tipo) =>
    mapaInicial[tipo].split('').map((situacao, indice) => ({
      id: tipo + doisDigitos(indice + 1),
      tipo,
      situacao,
      indice,
      capacidadeMax: capacidadeDaSala(tipo, indice),
    })),
  );

  let reservas;
  let minutosUsados;
  let horarioBase;
  let instanteInicial;
  let escolha;
  let horaPendente = null;
  let proximoNumero = 4200;

  /* ----- Utilidades ----- */
  const formatarHora = (minutos) =>
    doisDigitos(Math.floor(minutos / 60)) + ':' + doisDigitos(minutos % 60);

  const criarItensResumo = (itens) =>
    itens.map(([termo, valor]) => '<div><dt>' + termo + '</dt><dd>' + valor + '</dd></div>').join('');

  /* ----- Regras de horário e disponibilidade ----- */
  const minutosAgora = () => horarioBase.minutos + (Date.now() - instanteInicial) / 60000;
  /* Sábado encerra às 12:00; nos demais dias, às 22:00 */
  const limiteDoDia = () => (horarioBase.diaSemana === 6 ? 720 : 1320);
  const proximaHoraCheia = () => Math.ceil(minutosAgora() / 60);
  const saldoDoTipo = (tipo) =>
    limitesDiarios[tiposSala[tipo].cota] - minutosUsados[tiposSala[tipo].cota];

  function salaEstaLivre(sala, inicio, fim) {
    if (sala.situacao === 'B') return false;
    /* Salas ocupadas ou reservadas liberam entre 1 e 3 horas depois (simulação) */
    const liberaEm = Math.min(limiteDoDia(), (proximaHoraCheia() + 1 + (sala.indice % 3)) * 60);
    if ((sala.situacao === 'O' || sala.situacao === 'R') && inicio < liberaEm) return false;
    return !reservas.some(
      (reserva) => reserva.sala === sala.id && inicio < reserva.fim && fim > reserva.inicio,
    );
  }

  const salasLivres = (tipo, hora, duracao) =>
    salas.filter(
      (sala) => sala.tipo === tipo && salaEstaLivre(sala, hora * 60, hora * 60 + duracao),
    );

  /* Alocação automática: escolhe a menor sala livre que comporta a quantidade informada */
  function encontrarMenorSala(tipo, hora, duracao, pessoas) {
    if (!tipo || hora === null || !pessoas) return null;
    const candidatas = salasLivres(tipo, hora, duracao).filter(
      (sala) => sala.capacidadeMax >= pessoas,
    );
    candidatas.sort((a, b) => a.capacidadeMax - b.capacidadeMax || a.indice - b.indice);
    return candidatas[0] || null;
  }

  /* Blocos fixos de no mínimo 1h (passo de 60 minutos, conforme Roadmap 2.5) */
  function duracoesDisponiveis() {
    const maxima = Math.min(
      tiposSala[escolha.tipo].duracaoMaxima,
      saldoDoTipo(escolha.tipo),
      limiteDoDia() - escolha.hora * 60,
    );
    const opcoes = [];
    for (let minutos = 60; minutos <= maxima; minutos += 60) opcoes.push(minutos);
    return opcoes;
  }

  function horarioPodeSerEscolhido(tipo, hora) {
    const horaLimite = limiteDoDia() / 60;
    if (!Number.isInteger(hora) || hora < proximaHoraCheia() || hora >= horaLimite) return false;
    if (hora * 60 - minutosAgora() < 90) return false;
    return salasLivres(tipo, hora, 60).length > 0;
  }

  function aplicarHoraSeDisponivel(hora) {
    if (!escolha.tipo || !horarioPodeSerEscolhido(escolha.tipo, hora)) return;
    escolha.hora = hora;
    const opcoes = duracoesDisponiveis();
    escolha.duracao = opcoes[0] || 60;
  }

  /* ----- Renderização das etapas ----- */
  function limparEscolha() {
    escolha = { tipo: null, hora: null, duracao: 60, pessoas: null };
  }

  function renderizarTipos() {
    porId('opcoes-tipo').innerHTML = Object.entries(tiposSala)
      .map(([chave, tipo]) => {
        const doTipo = salas.filter((sala) => sala.tipo === chave);
        const livres = doTipo.filter((sala) => sala.situacao === 'L').length;
        return (
          '<button type="button" class="opcao-tipo" data-tipo="' +
          chave +
          '" aria-pressed="' +
          (escolha.tipo === chave) +
          '">' +
          '<b>' +
          tipo.nome +
          '</b>' +
          '<span class="salas-disponiveis">' +
          livres +
          ' de ' +
          doTipo.length +
          ' livres agora</span>' +
          '<span class="descricao-tipo">' +
          tipo.descricao +
          '</span></button>'
        );
      })
      .join('');
  }

  function criarBotaoHorario(hora) {
    const somenteBalcao = hora * 60 - minutosAgora() < 90;
    const livres = salasLivres(escolha.tipo, hora, 60).length;
    let texto = livres ? livres + ' livres' : 'Sem salas livres';
    if (somenteBalcao) texto = 'Só balcão / repescagem';
    return (
      '<button type="button" class="opcao-horario" data-hora="' +
      hora +
      '" aria-pressed="' +
      (escolha.hora === hora) +
      '"' +
      (somenteBalcao || !livres ? ' disabled' : '') +
      '>' +
      '<b>' +
      doisDigitos(hora) +
      ':00</b><span>' +
      texto +
      '</span></button>'
    );
  }

  function criarCampoDuracao() {
    const opcoes = duracoesDisponiveis();
    if (!opcoes.length) {
      return '<p class="texto-ajuda margem-superior">Não há duração disponível neste horário com o seu limite diário.</p>';
    }
    const itens = opcoes
      .map(
        (minutos) =>
          '<option value="' +
          minutos +
          '"' +
          (minutos === escolha.duracao ? ' selected' : '') +
          '>' +
          formatarDuracao(minutos) +
          '</option>',
      )
      .join('');
    return (
      '<div class="linha-campos"><div><label class="rotulo" for="duracao">Duração (blocos de 1h)</label><select class="campo" id="duracao">' +
      itens +
      '</select></div></div>'
    );
  }

  function renderizarHorarios() {
    const conteudo = porId('conteudo-horario');
    if (!escolha.tipo) {
      conteudo.innerHTML = '<p class="texto-ajuda">Escolha o tipo de sala primeiro.</p>';
      return;
    }
    const saldo = saldoDoTipo(escolha.tipo);
    const categoria = escolha.tipo === 'I' ? 'salas individuais' : 'salas de grupo e multimídia';
    const textoSaldo =
      saldo > 0
        ? 'Você ainda pode reservar <b>&nbsp;' +
          formatarDuracao(saldo) +
          '&nbsp;</b> hoje em ' +
          categoria +
          '.'
        : 'Você atingiu o limite diário de ' + categoria + '.';
    let botoes = '';
    for (let hora = proximaHoraCheia(); hora < limiteDoDia() / 60; hora++) {
      botoes += criarBotaoHorario(hora);
    }
    conteudo.innerHTML =
      '<p class="saldo-diario">' +
      textoSaldo +
      '</p>' +
      (botoes
        ? '<div class="grade-horarios">' + botoes + '</div>'
        : '<p class="texto-ajuda">Não há mais horários para reserva online hoje.</p>') +
      (escolha.hora === null ? '' : criarCampoDuracao());
  }

  function renderizarAlocacao() {
    const conteudo = porId('conteudo-sala');
    if (escolha.hora === null) {
      conteudo.innerHTML = '<p class="texto-ajuda">Escolha o horário primeiro.</p>';
      return;
    }
    const livres = salasLivres(escolha.tipo, escolha.hora, escolha.duracao);
    const { nome, andar, minimo, maximo } = tiposSala[escolha.tipo];
    const inicio = escolha.hora * 60;
    const intervalo = formatarHora(inicio) + ' às ' + formatarHora(inicio + escolha.duracao);

    let blocoAlocacao;
    if (!escolha.pessoas) {
      blocoAlocacao =
        '<div class="alocacao-automatica">' +
        icones.info +
        '<div>Informe o número de pessoas para o sistema selecionar automaticamente a <b>menor sala livre</b> que comporta o grupo (' +
        livres.length +
        (livres.length === 1 ? ' sala livre' : ' salas livres') +
        ' das ' +
        intervalo +
        ').</div></div>';
    } else {
      const salaPrevista = encontrarMenorSala(
        escolha.tipo,
        escolha.hora,
        escolha.duracao,
        escolha.pessoas,
      );
      if (salaPrevista) {
        blocoAlocacao =
          '<div class="alocacao-automatica alocacao-definida">' +
          icones.confirmado +
          '<div>Sala prevista: <b>' +
          salaPrevista.id +
          '</b> (até ' +
          salaPrevista.capacidadeMax +
          ' pessoas · ' +
          andar +
          'º andar) — menor sala livre para ' +
          escolha.pessoas +
          (escolha.pessoas === 1 ? ' pessoa' : ' pessoas') +
          '. Você será notificado caso haja troca para outra sala do mesmo tipo.</div></div>';
      } else {
        blocoAlocacao =
          '<div class="alocacao-automatica alocacao-indisponivel" role="alert">' +
          icones.alerta +
          '<div>Nenhuma sala ' +
          nome.toLowerCase() +
          ' livre comporta <b>' +
          escolha.pessoas +
          ' pessoas</b> das ' +
          intervalo +
          '. Tente outro horário ou ajuste a quantidade de pessoas.</div></div>';
      }
    }

    conteudo.innerHTML =
      '<div class="linha-campos linha-campos-topo"><div><span class="rotulo" id="rotulo-pessoas">Número de pessoas</span>' +
      '<div class="contador-pessoas" role="group" aria-labelledby="rotulo-pessoas">' +
      '<button type="button" data-passo="-1" aria-label="Diminuir">−</button>' +
      '<output aria-live="polite">' +
      (escolha.pessoas || '–') +
      '</output>' +
      '<button type="button" data-passo="1" aria-label="Aumentar">+</button></div></div>' +
      '<p class="texto-ajuda">' +
      nome +
      ': de ' +
      minimo +
      ' a ' +
      maximo +
      ' pessoas.</p></div>' +
      blocoAlocacao;
  }

  function renderizarResumo() {
    porId('alerta-erro').classList.remove('visivel');
    const tipo = tiposSala[escolha.tipo];
    const temHora = escolha.hora !== null;
    const salaPrevista =
      temHora && escolha.pessoas
        ? encontrarMenorSala(escolha.tipo, escolha.hora, escolha.duracao, escolha.pessoas)
        : null;
    const pronto =
      temHora &&
      duracoesDisponiveis().includes(escolha.duracao) &&
      escolha.pessoas >= tipo.minimo &&
      escolha.pessoas <= tipo.maximo &&
      Boolean(salaPrevista);
    const inicio = escolha.hora * 60;

    let textoSala = '—';
    if (temHora) {
      if (!escolha.pessoas) textoSala = 'Automática (menor livre)';
      else if (salaPrevista)
        textoSala = salaPrevista.id + ' (até ' + salaPrevista.capacidadeMax + ' pess.)';
      else textoSala = 'Indisponível para ' + escolha.pessoas + ' pess.';
    }

    const itens = [
      ['Tipo', tipo ? tipo.nome : '—'],
      ['Andar', tipo ? tipo.andar + 'º andar' : '—'],
      ['Data', 'Hoje'],
      [
        'Horário',
        temHora ? formatarHora(inicio) + ' – ' + formatarHora(inicio + escolha.duracao) : '—',
      ],
      ['Sala', textoSala],
      ['Pessoas', escolha.pessoas || '—'],
    ];
    if (temHora) {
      itens.push([
        'Saldo após reservar',
        formatarDuracao(Math.max(0, saldoDoTipo(escolha.tipo) - escolha.duracao)),
      ]);
    }
    porId('resumo-reserva').innerHTML = criarItensResumo(itens);
    porId('botao-confirmar').disabled = !pronto;
    porId('dica-confirmacao').textContent = pronto
      ? 'Chave retirada no balcão, com 15 min de tolerância.'
      : 'Complete as etapas para confirmar.';
  }

  function atualizarEtapa(id, ativa, concluida) {
    const etapa = porId(id);
    etapa.toggleAttribute('data-inativa', !ativa);
    etapa.toggleAttribute('inert', !ativa);
    etapa.classList.toggle('concluida', concluida);
  }

  function renderizar() {
    const temTipo = Boolean(escolha.tipo);
    const temHora = escolha.hora !== null;
    const salaPrevista =
      temHora && escolha.pessoas
        ? encontrarMenorSala(escolha.tipo, escolha.hora, escolha.duracao, escolha.pessoas)
        : null;
    renderizarTipos();
    atualizarEtapa('etapa-tipo', true, temTipo);
    atualizarEtapa('etapa-horario', temTipo, temHora);
    atualizarEtapa('etapa-sala', temHora, Boolean(salaPrevista));
    renderizarHorarios();
    renderizarAlocacao();
    renderizarResumo();
  }

  function aplicarParametrosUrl() {
    const parametros = new URLSearchParams(location.search);
    const tipoUrl = parametros.get('tipo');
    const horaUrl = parametros.get('hora');
    const horaNumerica = horaUrl !== null ? Number(horaUrl) : null;

    if (tipoUrl && tiposSala[tipoUrl]) {
      escolha.tipo = tipoUrl;
      if (Number.isInteger(horaNumerica)) {
        aplicarHoraSeDisponivel(horaNumerica);
      }
      horaPendente = null;
    } else if (Number.isInteger(horaNumerica)) {
      horaPendente = horaNumerica;
    }
  }

  function iniciar() {
    horarioBase = obterHorarioBase();
    instanteInicial = Date.now();
    reservas = [];
    minutosUsados = { ...usoInicial };
    limparEscolha();
    aplicarParametrosUrl();

    porId('aviso-simulacao').hidden = !horarioBase.simulado;
    if (horarioBase.simulado) {
      porId('aviso-simulacao').innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/></svg><span>Fora do expediente ou modo de demonstração: usando um horário simulado (terça, 15:05).</span>';
    }
    renderizar();
  }

  function confirmarReserva() {
    const { tipo, hora, duracao, pessoas } = escolha;
    const salaAlocada = encontrarMenorSala(tipo, hora, duracao, pessoas);
    if (!salaAlocada) {
      porId('alerta-erro').querySelector('span').textContent =
        'Não há mais sala compatível disponível nesse horário. Escolha outro horário.';
      porId('alerta-erro').classList.add('visivel');
      return;
    }
    const inicio = hora * 60;
    const codigo = 'R-' + proximoNumero++;
    reservas.push({ sala: salaAlocada.id, inicio, fim: inicio + duracao });
    minutosUsados[tiposSala[tipo].cota] += duracao;
    porId('dados-confirmacao').innerHTML = criarItensResumo([
      ['Código', codigo],
      [
        'Sala alocada',
        salaAlocada.id +
          ' · ' +
          tiposSala[tipo].nome +
          ' (até ' +
          salaAlocada.capacidadeMax +
          ' pessoas)',
      ],
      ['Andar', tiposSala[tipo].andar + 'º andar'],
      ['Data', 'Hoje'],
      ['Horário', formatarHora(inicio) + ' – ' + formatarHora(inicio + duracao)],
      ['Pessoas', pessoas],
      ['Alocação', 'Menor sala livre (aviso prévio em caso de troca)'],
      ['Retirar a chave até', formatarHora(inicio + 15) + ' (no balcão)'],
    ]);
    porId('fluxo-reserva').hidden = true;
    porId('confirmacao').hidden = false;
    mostrarNotificacao(
      'Reserva ' + codigo + ' confirmada! Sala ' + salaAlocada.id + ' alocada para você.',
      4200,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function novaReserva() {
    const fluxo = porId('fluxo-reserva');
    limparEscolha();
    horaPendente = null;
    porId('confirmacao').hidden = true;
    fluxo.hidden = false;
    fluxo.classList.remove('surgir');
    void fluxo.offsetWidth;
    fluxo.classList.add('surgir');
    renderizar();
  }

  /* ----- Eventos ----- */
  function aoClicarEmBotao(idContainer, tratar) {
    porId(idContainer).addEventListener('click', (evento) => {
      const botao = evento.target.closest('button');
      if (botao) tratar(botao);
    });
  }

  aoClicarEmBotao('opcoes-tipo', (botao) => {
    limparEscolha();
    escolha.tipo = botao.dataset.tipo;
    if (horaPendente !== null) {
      aplicarHoraSeDisponivel(horaPendente);
      horaPendente = null;
    }
    renderizar();
  });

  aoClicarEmBotao('conteudo-horario', (botao) => {
    escolha.hora = Number(botao.dataset.hora);
    const opcoes = duracoesDisponiveis();
    escolha.duracao = opcoes[0] || 60;
    renderizar();
  });

  porId('conteudo-horario').addEventListener('change', (evento) => {
    if (evento.target.id !== 'duracao') return;
    escolha.duracao = Number(evento.target.value);
    renderizar();
  });

  aoClicarEmBotao('conteudo-sala', (botao) => {
    const { passo } = botao.dataset;
    if (passo) {
      const { minimo, maximo } = tiposSala[escolha.tipo];
      escolha.pessoas = escolha.pessoas
        ? Math.max(minimo, Math.min(maximo, escolha.pessoas + Number(passo)))
        : minimo;
    }
    renderizar();
  });

  porId('botao-confirmar').addEventListener('click', confirmarReserva);
  porId('botao-nova-reserva').addEventListener('click', novaReserva);
  window.addEventListener('hashchange', iniciar);

  iniciarCabecalho();
  iniciar();
})();
