const CHAVE_ARMAZENAMENTO = "kanbanEstadoOperacional";

const sequenciaVisualTarefas = [
  { codigo: "pendente", rotulo: "A fazer", cor: "tomato" },
  { codigo: "executando", rotulo: "Em andamento", cor: "orange" },
  { codigo: "finalizada", rotulo: "Concluídas", cor: "mediumseagreen" }
];
const nomesNivel = { baixa: "Baixa", media: "Média", alta: "Alta" };

let listaAtividades = [];
let idEditando = null;
let graficoPizza = null;

const porId = (id) => document.getElementById(id);

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function lerArmazenamento() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_ARMAZENAMENTO));
    listaAtividades = Array.isArray(dados) ? dados : [];
  } catch (erro) {
    listaAtividades = [];
  }
}

function gravarArmazenamento() {
  localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(listaAtividades));
}

function atualizarDistribuicaoKanban(quantitativoSituacoes) {
  const valores = sequenciaVisualTarefas.map((s) => quantitativoSituacoes[s.codigo]);
  const vazio = valores.every((v) => v === 0);
  const rotulos = vazio ? ["Sem tarefas"] : sequenciaVisualTarefas.map((s) => s.rotulo);
  const dados = vazio ? [1] : valores;
  const cores = vazio ? ["lightsteelblue"] : sequenciaVisualTarefas.map((s) => s.cor);

  if (!graficoPizza) {
    Chart.defaults.color = "darkslategray";
    graficoPizza = new Chart(porId("canvasDistribuicao"), {
      type: "pie",
      data: { labels: rotulos, datasets: [{ data: dados, backgroundColor: cores, borderColor: "white" }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
    });
    return;
  }
  graficoPizza.data.labels = rotulos;
  graficoPizza.data.datasets[0].data = dados;
  graficoPizza.data.datasets[0].backgroundColor = cores;
  graficoPizza.update();
}

function botao(texto, acao, id, destino, classe) {
  const b = criar("button", classe, texto);
  b.dataset.acao = acao;
  b.dataset.id = id;
  if (destino) b.dataset.destino = destino;
  return b;
}

function montarCartao(atividade) {
  const [ano, mes, dia] = atividade.prazo.split("-");
  const cartao = criar("article", "cartao " + atividade.situacao);
  const linhaInfo = criar("p");
  linhaInfo.append(
    criar("span", "selo " + atividade.prioridade, nomesNivel[atividade.prioridade]),
    "Prazo: " + dia + "/" + mes + "/" + ano
  );
  const acoes = criar("div", "acoes");
  sequenciaVisualTarefas
    .filter((s) => s.codigo !== atividade.situacao)
    .forEach((s) => acoes.append(botao("→ " + s.rotulo, "mover", atividade.id, s.codigo)));
  acoes.append(botao("Editar", "editar", atividade.id), botao("Excluir", "excluir", atividade.id, null, "remover"));
  cartao.append(criar("h4", "", atividade.titulo), criar("p", "", atividade.descricao), linhaInfo, acoes);
  return cartao;
}

function sincronizarEstadoQuadro() {
  const quantitativoSituacoes = {};
  sequenciaVisualTarefas.forEach((s) => {
    quantitativoSituacoes[s.codigo] = listaAtividades.filter((a) => a.situacao === s.codigo).length;
  });

  const quadro = porId("quadro");
  quadro.innerHTML = "";
  sequenciaVisualTarefas.forEach((s) => {
    const coluna = criar("div", "coluna " + s.codigo);
    const topo = criar("h3");
    topo.append(criar("span", "", s.rotulo), criar("b", "contador", quantitativoSituacoes[s.codigo]));
    coluna.append(topo);
    listaAtividades.filter((a) => a.situacao === s.codigo).forEach((a) => coluna.append(montarCartao(a)));
    quadro.append(coluna);
  });

  atualizarDistribuicaoKanban(quantitativoSituacoes);
}

function reiniciarFormulario() {
  porId("formularioAtividade").reset();
  idEditando = null;
  porId("tituloFormulario").textContent = "Nova atividade";
  porId("botaoEnviar").textContent = "Adicionar atividade";
  porId("mensagemAviso").textContent = "";
}

porId("formularioAtividade").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const titulo = porId("campoNome").value.trim();
  const descricao = porId("campoDetalhes").value.trim();
  const prioridade = porId("campoNivel").value;
  const prazo = porId("campoData").value;

  if (!titulo || !descricao || !prioridade || !prazo) {
    porId("mensagemAviso").textContent = "Todos os campos são obrigatórios.";
    return;
  }

  if (idEditando) {
    // A situação é mantida ao editar
    Object.assign(listaAtividades.find((a) => a.id === idEditando), { titulo, descricao, prioridade, prazo });
  } else {
    const registroTarefaKanban = { id: Date.now() + "-" + Math.random().toString(36).slice(2, 8), titulo, descricao, prioridade, prazo, situacao: "pendente" };
    listaAtividades.push(registroTarefaKanban);
  }

  gravarArmazenamento();
  reiniciarFormulario();
  sincronizarEstadoQuadro();
});

porId("quadro").addEventListener("click", (evento) => {
  const alvo = evento.target.closest("button");
  if (!alvo) return;
  const { acao, id, destino } = alvo.dataset;
  const atividade = listaAtividades.find((a) => a.id === id);
  if (!atividade) return;

  if (acao === "mover") {
    atividade.situacao = destino;
    // Estado visual
  } else if (acao === "excluir") {
    // Confirm de Excluir
    if (!confirm("Excluir esta atividade definitivamente?")) return;
    listaAtividades = listaAtividades.filter((a) => a.id !== id);
    if (idEditando === id) reiniciarFormulario();
  } else if (acao === "editar") {
    idEditando = id;
    porId("campoNome").value = atividade.titulo;
    porId("campoDetalhes").value = atividade.descricao;
    porId("campoNivel").value = atividade.prioridade;
    porId("campoData").value = atividade.prazo;
    porId("tituloFormulario").textContent = "Editar atividade";
    porId("botaoEnviar").textContent = "Salvar alterações";
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  gravarArmazenamento();
  sincronizarEstadoQuadro();
});

lerArmazenamento();
sincronizarEstadoQuadro();
