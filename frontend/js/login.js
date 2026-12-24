(() => {
  const { ROTAS, porId, salvarEmailUsuario, limparSessao, ehAtendente } = window.App;
  
  const DOMINIO_INSTITUCIONAL = '@pucpr.edu.br';
  const CODIGO_PROTOTIPO = '123456';
  const TEMPO_REENVIO_SEGUNDOS = 60;
  const TEMPO_EXPIRACAO_MS = 10 * 60 * 1000;
  const QUANTIDADE_DIGITOS = 6;

  const etapas = [porId('etapa-email'), porId('etapa-codigo'), porId('etapa-sucesso')];

  const containerCodigo = porId('campos-codigo');
  const campoEmail = porId('campo-email');
  const botaoEnviarCodigo = porId('botao-enviar-codigo');
  const botaoConfirmarCodigo = porId('botao-confirmar-codigo');
  const botaoReenviar = porId('botao-reenviar');
  const botaoTrocarEmail = porId('botao-trocar-email');
  const botaoContinuar = porId('botao-continuar');
  const botaoSair = porId('botao-sair');

  let temporizadorReenvio = null;
  let expiraEm = 0;
  let emailAtual = '';

  if (location.hash === '#sessao-expirada') {
    porId('aviso-sessao-expirada').hidden = false;
  }

  function irParaEtapa(indiceEtapa, elementoFoco) {
    etapas.forEach((etapa, indice) => {
      if (indice === indiceEtapa) {
        etapa.dataset.state = 'in';
        etapa.removeAttribute('inert');
      } else {
        etapa.dataset.state = indice < indiceEtapa ? 'out-left' : 'out-right';
        etapa.setAttribute('inert', '');
      }
    });

    if (elementoFoco) {
      setTimeout(() => elementoFoco.focus(), 360);
    }
  }

  function exibirErro(idAlerta, mensagem) {
    const alerta = porId(idAlerta);
    alerta.querySelector('span').textContent = mensagem;
    alerta.classList.add('visivel');
    alerta.classList.remove('animacao-erro');
    void alerta.offsetWidth;
    alerta.classList.add('animacao-erro');
  }

  function ocultarErro(idAlerta) {
    porId(idAlerta).classList.remove('visivel');
  }

  function definirEstadoCarregando(botao, carregando, textoPadrao, textoCarregando) {
    botao.disabled = carregando;
    botao.textContent = carregando ? textoCarregando : textoPadrao;
  }

  function simularEnvioCodigo() {
    return new Promise((resolver, rejeitar) => {
      setTimeout(() => {
        if (navigator.onLine === false) {
          rejeitar();
        } else {
          resolver();
        }
      }, 1100);
    });
  }

  /* ----- Campos do código de 6 dígitos ----- */
  const camposDigitos = [];

  for (let indice = 0; indice < QUANTIDADE_DIGITOS; indice++) {
    const campo = document.createElement('input');
    campo.className = 'campo-entrada';
    campo.type = 'text';
    campo.inputMode = 'numeric';
    campo.maxLength = 1;
    campo.placeholder = '';
    campo.setAttribute('aria-label', `Dígito ${indice + 1} de ${QUANTIDADE_DIGITOS}`);
    campo.autocomplete = indice === 0 ? 'one-time-code' : 'off';

    containerCodigo.appendChild(campo);
    camposDigitos.push(campo);
  }

  function preencherCodigo(texto) {
    const digitos = texto.replace(/\D/g, '').slice(0, QUANTIDADE_DIGITOS);

    camposDigitos.forEach((campo, indice) => {
      campo.value = digitos[indice] || '';
    });

    const indiceFoco = Math.min(digitos.length, QUANTIDADE_DIGITOS - 1);
    camposDigitos[indiceFoco].focus();
  }

  function limparCamposCodigo() {
    camposDigitos.forEach((campo) => {
      campo.value = '';
    });
  }

  function obterCodigoDigitado() {
    return camposDigitos.map((campo) => campo.value).join('');
  }

  camposDigitos.forEach((campo, indice) => {
    campo.addEventListener('input', () => {
      const valorNumerico = campo.value.replace(/\D/g, '');

      if (valorNumerico.length > 1) {
        preencherCodigo(valorNumerico);
        return;
      }

      campo.value = valorNumerico;
      ocultarErro('erro-codigo');

      if (valorNumerico && indice < QUANTIDADE_DIGITOS - 1) {
        camposDigitos[indice + 1].focus();
      }
    });

    campo.addEventListener('keydown', (evento) => {
      if (evento.key === 'Backspace' && !campo.value && indice > 0) {
        camposDigitos[indice - 1].value = '';
        camposDigitos[indice - 1].focus();
      }

      if (evento.key === 'ArrowLeft' && indice > 0) {
        camposDigitos[indice - 1].focus();
      }

      if (evento.key === 'ArrowRight' && indice < QUANTIDADE_DIGITOS - 1) {
        camposDigitos[indice + 1].focus();
      }
    });

    campo.addEventListener('paste', (evento) => {
      evento.preventDefault();
      const textoColado = (evento.clipboardData || window.clipboardData).getData('text');
      preencherCodigo(textoColado);
    });

    campo.addEventListener('focus', () => campo.select());
  });

  /* ----- Contagem regressiva para reenvio ----- */
  function iniciarContagemReenvio() {
    let segundosRestantes = TEMPO_REENVIO_SEGUNDOS;

    botaoReenviar.disabled = true;
    botaoReenviar.textContent = `Reenviar em ${segundosRestantes}s`;
    clearInterval(temporizadorReenvio);

    temporizadorReenvio = setInterval(() => {
      segundosRestantes--;

      if (segundosRestantes <= 0) {
        clearInterval(temporizadorReenvio);
        botaoReenviar.disabled = false;
        botaoReenviar.textContent = 'Reenviar código';
      } else {
        botaoReenviar.textContent = `Reenviar em ${segundosRestantes}s`;
      }
    }, 1000);
  }

  /* ----- Passo 1: Envio do e-mail ----- */
  porId('formulario-email').addEventListener('submit', (evento) => {
    evento.preventDefault();
    ocultarErro('erro-email');

    const emailDigitado = campoEmail.value.trim().toLowerCase();
    const formatoEmailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailDigitado);

    if (!formatoEmailValido) {
      exibirErro('erro-email', 'Digite um endereço de e-mail válido.');
      return;
    }

    if (!emailDigitado.endsWith(DOMINIO_INSTITUCIONAL)) {
      exibirErro(
        'erro-email',
        `Use um e-mail institucional que termine em ${DOMINIO_INSTITUCIONAL}.`,
      );
      return;
    }

    definirEstadoCarregando(botaoEnviarCodigo, true, 'Receber código', 'Enviando código...');

    simularEnvioCodigo()
      .then(() => {
        emailAtual = emailDigitado;
        porId('email-exibido').textContent = emailDigitado;
        expiraEm = Date.now() + TEMPO_EXPIRACAO_MS;

        limparCamposCodigo();
        ocultarErro('erro-codigo');
        definirEstadoCarregando(botaoEnviarCodigo, false, 'Receber código', '');
        iniciarContagemReenvio();
        irParaEtapa(1, camposDigitos[0]);
      })
      .catch(() => {
        definirEstadoCarregando(botaoEnviarCodigo, false, 'Receber código', '');
        exibirErro(
          'erro-email',
          'Não foi possível enviar o código. Verifique sua conexão e tente novamente.',
        );
      });
  });

  /* ----- Reenvio ----- */
  botaoReenviar.addEventListener('click', () => {
    ocultarErro('erro-codigo');
    expiraEm = Date.now() + TEMPO_EXPIRACAO_MS;
    iniciarContagemReenvio();
    limparCamposCodigo();
    camposDigitos[0].focus();
  });

  /* ----- Passo 2: Validação do código ----- */
  porId('formulario-codigo').addEventListener('submit', (evento) => {
    evento.preventDefault();
    ocultarErro('erro-codigo');

    const codigoDigitado = obterCodigoDigitado();

    if (codigoDigitado.length < QUANTIDADE_DIGITOS) {
      exibirErro('erro-codigo', 'Digite os 6 dígitos do código.');
      return;
    }

    definirEstadoCarregando(botaoConfirmarCodigo, true, 'Entrar', 'Verificando...');

    setTimeout(() => {
      definirEstadoCarregando(botaoConfirmarCodigo, false, 'Entrar', '');

      if (Date.now() > expiraEm) {
        exibirErro('erro-codigo', 'Este código expirou. Reenvie um novo código para continuar.');
        return;
      }

      if (codigoDigitado !== CODIGO_PROTOTIPO) {
        exibirErro(
          'erro-codigo',
          'Código inválido. Confira os dígitos ou reenvie um novo código. (Protótipo: use 123456)',
        );
        limparCamposCodigo();
        camposDigitos[0].focus();
        return;
      }

      clearInterval(temporizadorReenvio);
      salvarEmailUsuario(emailAtual);
      porId('usuario-autenticado').textContent = emailAtual;

      if (ehAtendente(emailAtual)) {
        botaoContinuar.href = ROTAS.balcao;
        botaoContinuar.textContent = 'Ir para o Painel do balcão';
      } else {
        botaoContinuar.href = ROTAS.inicio;
        botaoContinuar.textContent = 'Ir para Salas agora';
      }

      irParaEtapa(2, botaoContinuar);
    }, 900);
  });

  /* ----- Navegação de retorno e troca de conta ----- */
  botaoTrocarEmail.addEventListener('click', () => {
    clearInterval(temporizadorReenvio);
    ocultarErro('erro-email');
    irParaEtapa(0, campoEmail);
  });

  botaoSair.addEventListener('click', () => {
    limparSessao();
    campoEmail.value = '';
    irParaEtapa(0, campoEmail);
  });
})();
