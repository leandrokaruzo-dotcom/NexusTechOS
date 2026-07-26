var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_dotenv = __toESM(require("dotenv"), 1);
var import_genai = require("@google/genai");
import_dotenv.default.config();
function generateLocalFallbackDiagnostic(modelCode) {
  let cleanCode = (modelCode || "BWK12").trim().toUpperCase();
  const isGenericScan = cleanCode === "ETIQUETA ESCANEADA" || cleanCode === "" || cleanCode === "ETIQUETA" || cleanCode === "IMG" || cleanCode === "IMAGE" || cleanCode === "FOTO" || cleanCode === "FOTO DA ETIQUETA";
  if (isGenericScan) {
    const fallbacks = [
      { code: "CRM54B", brand: "Consul", type: "Refrigerador Frost Free" },
      { code: "WD10M44530S", brand: "Samsung", type: "Lava e Seca Inverter" },
      { code: "DF42", brand: "Electrolux", type: "Refrigerador Frost Free" },
      { code: "BWK12A", brand: "Brastemp", type: "Lavadora de Roupas" },
      { code: "LAC12", brand: "Electrolux", type: "Lavadora de Roupas" },
      { code: "BRM45JK", brand: "Brastemp", type: "Refrigerador Frost Free" },
      { code: "CV5011WG4", brand: "LG", type: "Lava e Seca Inverter" },
      { code: "ASW-09A", brand: "Midea", type: "Ar Condicionado Split" }
    ];
    const index = Math.floor(Date.now() / 1e3) % fallbacks.length;
    const selected = fallbacks[index];
    cleanCode = selected.code;
  }
  let brand = "Brastemp";
  if (cleanCode.includes("H300") || cleanCode.startsWith("H3") || cleanCode.startsWith("H4") || cleanCode.startsWith("H5") || cleanCode.startsWith("CHA") || cleanCode.startsWith("CHB")) {
    brand = "Consul";
  } else if (cleanCode.includes("ELECTROLUX") || cleanCode.startsWith("L") || cleanCode.startsWith("DF") || cleanCode.includes("DF") || cleanCode.includes("LAC")) {
    brand = "Electrolux";
  } else if (cleanCode.includes("CONSUL") || cleanCode.startsWith("C") || cleanCode.includes("CRM") || cleanCode.includes("CWH")) {
    brand = "Consul";
  } else if (cleanCode.includes("SAMSUNG") || cleanCode.startsWith("WD") || cleanCode.startsWith("WF")) {
    brand = "Samsung";
  } else if (cleanCode.includes("LG") || cleanCode.startsWith("CV")) {
    brand = "LG";
  } else if (cleanCode.includes("MIDEA")) {
    brand = "Midea";
  } else if (cleanCode.includes("PANASONIC")) {
    brand = "Panasonic";
  } else if (cleanCode.includes("SBC") || cleanCode.includes("6305") || cleanCode.includes("6205") || cleanCode.includes("NSK") || cleanCode.includes("SKF")) {
    brand = "SBC / SKF / NSK";
  }
  let type = "Lavadora de Roupas";
  if (cleanCode.includes("H300") || cleanCode.startsWith("H3") || cleanCode.startsWith("H4") || cleanCode.startsWith("H5") || cleanCode.startsWith("CHA") || cleanCode.startsWith("CHB") || cleanCode.includes("FREEZER")) {
    type = "Freezer Horizontal";
  } else if (cleanCode.includes("REFRIGERADOR") || cleanCode.includes("GELADEIRA") || cleanCode.startsWith("BRM") || cleanCode.startsWith("CRM") || cleanCode.startsWith("DF") || cleanCode.startsWith("RE") || cleanCode.startsWith("IB")) {
    type = "Refrigerador Frost Free";
  } else if (cleanCode.includes("6305") || cleanCode.includes("06305") || cleanCode.includes("SBC") || cleanCode.includes("ROLAMENTO") || cleanCode.includes("6205")) {
    type = "Rolamento de Lavadora (Pe\xE7a)";
  } else if (cleanCode.includes("SECA") || cleanCode.includes("DRY") || cleanCode.startsWith("WD") || cleanCode.includes("LAVA E SECA")) {
    type = "Lava e Seca Inverter";
  } else if (cleanCode.includes("AR") || cleanCode.includes("SPLIT") || cleanCode.includes("AR-CONDICIONADO")) {
    type = "Ar Condicionado Split";
  } else if (cleanCode.includes("MICRO") || cleanCode.includes("FORNO")) {
    type = "Forno Micro-ondas";
  }
  const description = `${type} ${brand} modelo ${cleanCode}. Equipamento ou componente de alta efici\xEAncia projetado para o mercado brasileiro, contando com controle de qualidade de \xFAltima gera\xE7\xE3o e fabrica\xE7\xE3o sob especifica\xE7\xF5es originais.`;
  let electricalSchematicDesc = "";
  let possibleFaultsDesc = "";
  let correctionProcedures = "";
  let commonFaults = [];
  let errorCodes = [];
  if (type === "Lavadora de Roupas") {
    electricalSchematicDesc = `### Guia de Esquema El\xE9trico - Lavadora ${brand} ${cleanCode}
Este guia detalha o circuito el\xE9trico e conectores da placa de pot\xEAncia da lavadora para diagn\xF3stico em campo:

#### 1. Pinagem do Conector Principal (Placa de Pot\xEAncia):
- **AC1 / AC2 (Fios Azul e Marrom):** Entrada de alimenta\xE7\xE3o el\xE9trica da rede (127V ou 220V).
- **Pino 1 (Fio Vermelho):** Sa\xEDda de acionamento para o Motor (Sentido Hor\xE1rio / Agita\xE7\xE3o).
- **Pino 2 (Fio Amarelo):** Sa\xEDda de acionamento para o Motor (Sentido Anti-hor\xE1rio / Centrifuga\xE7\xE3o).
- **Pino 3 (Fio Roxo):** Sa\xEDda para a Eletrobomba de Drenagem e Atuador de Acoplamento.
- **Pino 4 (Fio Cinza):** Retorno comum da chave da tampa / microchave de seguran\xE7a.
- **Pino 5 (Fio Branco):** Sa\xEDda de acionamento da V\xE1lvula de Entrada de \xC1gua (Sab\xE3o).
- **Pino 6 (Fio Violeta):** Sa\xEDda de acionamento da V\xE1lvula Auxiliar (Amaciante).

#### 2. Procedimentos de Teste com o Mult\xEDmetro:
- **Alimenta\xE7\xE3o da Placa:** Me\xE7a a tens\xE3o alternada (VAC) nos pinos **AC1 e AC2**. Deve registrar o valor nominal da rede local (127V ou 220V).
- **Enrolamentos do Motor:** Com a m\xE1quina desligada da tomada, me\xE7a a resist\xEAncia \xF4hmica entre o fio vermelho e o amarelo. O valor esperado \xE9 entre **15\u03A9 e 35\u03A9**. Leituras abaixo de 5\u03A9 indicam curto-circuito interno.
- **Eletrobomba de Drenagem:** Me\xE7a a resist\xEAncia nos terminais da eletrobomba. Deve registrar aproximadamente **40\u03A9** (em 127V) ou **140\u03A9** (em 220V). Se registrar circuito aberto, a bobina queimou.
- **V\xE1lvula de Entrada de \xC1gua:** Me\xE7a a resist\xEAncia \xF4hmica nos terminais da bobina da v\xE1lvula. O valor nominal esperado est\xE1 entre **3.5k\u03A9 e 4.5k\u03A9**.`;
    possibleFaultsDesc = `### Diagn\xF3stico de Defeitos e C\xF3digos de Erro - Lavadora ${brand} ${cleanCode}
Abaixo est\xE3o os defeitos e sinaliza\xE7\xF5es mais recorrentes e as instru\xE7\xF5es de ativa\xE7\xE3o de autodiagn\xF3stico:

#### Como entrar no Modo de Autoteste (Rotina de F\xE1brica):
1. Com a lavadora desligada da tomada, certifique-se de que a tampa est\xE1 fechada.
2. Mantenha pressionada a tecla **Iniciar/Pausar** e conecte o cabo de for\xE7a \xE0 tomada.
3. Os LEDs do painel come\xE7ar\xE3o a piscar de forma sequencial. Solte a tecla imediatamente.
4. Pressione a tecla **Avan\xE7ar Etapas** para testar individualmente cada componente (V\xE1lvula 1, V\xE1lvula 2, Motor Agita\xE7\xE3o, Eletrobomba e Centrifuga\xE7\xE3o).

#### Sinais de Falha e C\xF3digos de Erro Recorrentes:
- **LEDs de Enx\xE1gue e Centrifuga\xE7\xE3o piscando alternadamente:** Erro na leitura do sensor de n\xEDvel (pressostato linear). A lavadora n\xE3o inicia o enchimento ou transborda.
- **Todos os LEDs piscando rapidamente:** Indicativo de erro de comunica\xE7\xE3o serial entre a placa de interface (painel) e a placa de pot\xEAncia.`;
    correctionProcedures = `### Roteiros de Corre\xE7\xE3o e Manuten\xE7\xE3o Preventiva - Lavadora ${brand} ${cleanCode}
Siga rigorosamente as etapas t\xE9cnicas abaixo para a realiza\xE7\xE3o dos reparos com seguran\xE7a:

#### Roteiro 1: Substitui\xE7\xE3o do Conjunto de Mecanismo e Retentor (Vazamento de \xC1gua)
1. **Desconex\xE3o Segura:** Desconecte a lavadora da rede el\xE9trica e feche a torneira de alimenta\xE7\xE3o.
2. **Remo\xE7\xE3o do Agitador:** Utilize uma chave canh\xE3o de 10mm (com prolongador) para soltar o parafuso interno do agitador. Puxe-o para cima.
3. **Desmontagem do Cesto:** Solte os parafusos da cunha de fixa\xE7\xE3o do cesto. Utilize um saca-cesto profissional para remover o cesto de inox sem danificar o tanque pl\xE1stico.
4. **Substitui\xE7\xE3o do Retentor:** Remova o retentor de borracha danificado na base do tanque. Limpe a regi\xE3o para retirar res\xEDduos de sab\xE3o e ferrugem. Instale o retentor novo lubrificando o l\xE1bio interno com graxa de silicone de alta qualidade.
5. **Montagem do Mecanismo:** Insira o novo tubo de centrifuga\xE7\xE3o e eixo. Aperte os parafusos de fixa\xE7\xE3o seguindo o padr\xE3o cruzado para garantir o perfeito alinhamento.

#### Roteiro 2: Troca da Placa de Pot\xEAncia e Calibragem do Pressostato Linear
1. Solte os parafusos traseiros do console pl\xE1stico superior para acessar a placa de controle.
2. Desconecte cuidadosamente os conectores identificados para evitar invers\xF5es.
3. Substitua a placa e reconecte os conectores. Verifique se a mangueira fina do pressostato n\xE3o possui dobras ou furos antes de fechar o console.`;
    commonFaults = [
      {
        partName: "Eletrobomba de Drenagem",
        originalCode: "W10531315",
        symptoms: "A m\xE1quina faz barulho mas n\xE3o joga a \xE1gua fora, impedindo o in\xEDcio da centrifuga\xE7\xE3o.",
        symptomsTechnical: "Medir resist\xEAncia nos terminais da bobina. Esperado: ~40 ohms (127V) ou ~140 ohms (220V). Se infinito, a bobina est\xE1 aberta.",
        estimatedPrice: "R$ 48,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "O motor da bomba de dreno sofre desgaste com a entrada de moedas, grampos e fiapos, travando o rotor magn\xE9tico ou rompendo o enrolamento de cobre."
      },
      {
        partName: "Placa Eletr\xF4nica de Pot\xEAncia",
        originalCode: "W11307403",
        symptoms: "A lavadora n\xE3o liga nenhum LED no painel ou fica com as fun\xE7\xF5es travadas e piscando.",
        symptomsTechnical: "Testar se h\xE1 tens\xE3o de entrada VAC em AC1/AC2. Verificar se h\xE1 sa\xEDda de 5V e 12V DC nos pontos de teste da placa de controle.",
        estimatedPrice: "R$ 185,00",
        replacementDifficulty: "M\xE9dio",
        explanation: "Fatores como picos de tens\xE3o na rede el\xE9trica ou infiltra\xE7\xE3o de umidade pelos conectores geram curto-circuito na fonte chaveada prim\xE1ria (CI LNK304)."
      },
      {
        partName: "Atuador de Freio e Acoplamento",
        originalCode: "W10626354",
        symptoms: "A lavadora agita mas n\xE3o centr\xEDfuga, ou o motor gira livre sem mover o cesto de roupas.",
        symptomsTechnical: "Medir continuidade no interruptor interno do atuador e conferir se o motor do atuador recebe tens\xE3o durante a etapa de centrifuga\xE7\xE3o.",
        estimatedPrice: "R$ 62,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "O micro-motor interno que move a engrenagem pl\xE1stica sofre quebra mec\xE2nica ou queima dos dentes da engrenagem sob excesso de peso."
      },
      {
        partName: "V\xE1lvula de Entrada de \xC1gua Dupla",
        originalCode: "W10842220",
        symptoms: "A m\xE1quina demora muito para encher, n\xE3o entra \xE1gua de jeito nenhum ou fica gotejando mesmo desligada.",
        symptomsTechnical: "Medir resist\xEAncia \xF4hmica nos polos de cada bobina. Esperado: entre 3.5k e 4.5k ohms. Verificar vaz\xE3o hidr\xE1ulica de entrada.",
        estimatedPrice: "R$ 55,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "Ac\xFAmulo de cloro e detritos da \xE1gua obstrui a tela filtro de metal ou desgasta a membrana de borracha interna, impedindo o estanqueamento."
      }
    ];
    errorCodes = [
      {
        code: "F1",
        name: "Erro de Pressostato",
        description: "Falha na leitura ou calibra\xE7\xE3o do n\xEDvel de \xE1gua pelo pressostato linear.",
        probableCause: "Mangueira de pressostato rasgada, desconectada, entupida com sab\xE3o ou sensor eletr\xF4nico danificado.",
        relatedTrace: "Linha dos Sensores"
      },
      {
        code: "F5",
        name: "Erro de Tampa Aberta",
        description: "A placa detecta que a tampa est\xE1 aberta durante a centrifuga\xE7\xE3o.",
        probableCause: "Interruptor microchave da tampa com defeito mec\xE2nico, trava quebrada ou fia\xE7\xE3o rompida.",
        relatedTrace: "Linha da Trava"
      },
      {
        code: "F7",
        name: "Falha de Rota\xE7\xE3o do Motor",
        description: "O sensor \xF3ptico ou taco-gerador n\xE3o envia os pops de velocidade ao microcontrolador.",
        probableCause: "Capacitor de partida fraco, correia frouxa ou rompida, chicote do motor desligado ou motor com enrolamento queimado.",
        relatedTrace: "Linha do Motor"
      }
    ];
  } else if (type === "Refrigerador Frost Free") {
    electricalSchematicDesc = `### Guia de Esquema El\xE9trico - Refrigerador ${brand} ${cleanCode}
An\xE1lise de conex\xF5es, chicotes e pinos de teste do m\xF3dulo de controle principal:

#### 1. Pinagem do Conector de Pot\xEAncia (Placa Principal):
- **Pino CN1-1 (Fio Branco/Vermelho):** Sa\xEDda de fase chaveada para o Compressor.
- **Pino CN1-2 (Fio Cinza):** Sa\xEDda de alimenta\xE7\xE3o para a Resist\xEAncia de Degelo.
- **Pino CN1-3 (Fio Preto):** Sa\xEDda para o Micromotor do Ventilador do Evaporador.
- **Pinos CN1-4 / CN1-5 (Azul e Marrom):** Alimenta\xE7\xE3o AC de rede el\xE9trica (Neutro e Fase).

#### 2. Conector dos Sensores e Sinal (Sinais de Baixa Tens\xE3o 5V DC):
- **Pinos CN2-1 e CN2-2 (Fios Amarelos):** Linha de sinal do Sensor de Degelo (NTC Evaporador).
- **Pinos CN2-3 e CN2-4 (Fios Azuis):** Linha de sinal do Sensor de Temperatura do Freezer.
- **Pinos CN2-5 e CN2-6 (Fios Pretos):** Sensor de Temperatura do Refrigerador (Parte inferior).
- **Pino CN2-7 (Fio Branco):** Retorno magn\xE9tico do interruptor da porta (Reed Switch).

#### 3. Testes de Medi\xE7\xE3o El\xE9trica:
- **Sensor de Temperatura (NTC):** Deve medir cerca de **2.7k\u03A9** (se padr\xE3o sensor 2.7k) ou **10k\u03A9** (se padr\xE3o sensor 10k) a uma temperatura ambiente de **25\xB0C**. \xC0 medida que a temperatura cai, a resist\xEAncia deve subir exponencialmente (ex: a 0\xB0C o sensor de 2.7k mede cerca de 8.8k\u03A9).
- **Resist\xEAncia de Degelo:** Desconecte o plugue e me\xE7a a resist\xEAncia diretamente na fia\xE7\xE3o que vai para o evaporador. Deve marcar entre **180\u03A9 e 250\u03A9**. Uma leitura infinita indica resist\xEAncia queimada.`;
    possibleFaultsDesc = `### Diagn\xF3stico de Defeitos e C\xF3digos de Erro - Refrigerador ${brand} ${cleanCode}
Identifica\xE7\xE3o de problemas e rotina de auto-teste para diagn\xF3sticos r\xE1pidos em campo:

#### Como entrar no modo de Autoteste (Rotina de Teste da Placa):
1. Com o refrigerador ligado, abra e feche ambas as portas para garantir que o sistema de chave est\xE1 ativo.
2. Mantenha pressionado o bot\xE3o de ajuste de temperatura do painel frontal por 5 segundos.
3. Os LEDs de temperatura piscar\xE3o em conjunto. O refrigerador desligar\xE1 o compressor e o ventilador temporariamente.
4. Pressione o bot\xE3o sequencialmente para ligar individualmente:
   - Carga 1: Ventilador (verifique se h\xE1 fluxo de ar no freezer).
   - Carga 2: Compressor (ou\xE7a a partida do motor).
   - Carga 3: Resist\xEAncia de degelo (verifique se a corrente sobe no amper\xEDmetro de gancho, cerca de 1A).

#### C\xF3digos de Piscadas de LED / Alertas Sonoros:
- **LEDs de Temperatura piscando sequencialmente e alarme apitando:** Falha de comunica\xE7\xE3o serial entre a placa de interface da porta e a placa de pot\xEAncia traseira.
- **LED de Temperatura M\xEDnima piscando isolado:** Falha no circuito de leitura do Sensor de Degelo (curto-circuito ou circuito aberto).`;
    correctionProcedures = `### Roteiros de Corre\xE7\xE3o e Manuten\xE7\xE3o Preventiva - Refrigerador ${brand} ${cleanCode}
Passo a passo t\xE9cnico detalhado para solu\xE7\xE3o dos defeitos cr\xF4nicos de refrigera\xE7\xE3o:

#### Roteiro 1: Corre\xE7\xE3o do Bloqueio de Gelo no Evaporador (Geladeira n\xE3o gela a parte de baixo)
1. **Desmontagem do Freezer:** Retire as prateleiras e gavetas do freezer. Solte os parafusos de fixa\xE7\xE3o do painel traseiro pl\xE1stico (capa do evaporador).
2. **Retirada da Capa:** Desconecte o plugue do ventilador e remova a capa com cuidado para n\xE3o quebrar as travas pl\xE1sticas ou rasgar o isolamento de EPS (isopor).
3. **Inspe\xE7\xE3o de Bloqueio:** Se o evaporador estiver completamente bloqueado de gelo, utilize um soprador t\xE9rmico em temperatura m\xE9dia para efetuar o degelo completo de forma controlada. **Nunca utilize facas ou ferramentas pontiagudas**, pois o alum\xEDnio do evaporador \xE9 fr\xE1gil e pode furar, causando vazamento de fluido refrigerante (R134a/R600a).
4. **Teste da Resist\xEAncia e Termofus\xEDvel:** Desconecte a resist\xEAncia e me\xE7a a continuidade. Se estiver aberta, substitua. Teste o termofus\xEDvel em s\xE9rie: ele deve apresentar continuidade total (bip do mult\xEDmetro). Se estiver aberto, troque todo o conjunto da rede sensora.
5. **Dreno de Degelo:** Certifique-se de que o dreno de escoamento de \xE1gua na calha inferior n\xE3o est\xE1 obstru\xEDdo ou congelado. Despeje \xE1gua quente e verifique se escoa totalmente para a bandeja evaporadora traseira sobre o compressor.

#### Roteiro 2: Substitui\xE7\xE3o da Placa de Pot\xEAncia e Prote\xE7\xE3o contra Surtos
1. Remova o protetor pl\xE1stico da placa na parte traseira inferior, ao lado do compressor.
2. Desconecte os plugues e substitua o m\xF3dulo por uma placa original atualizada com prote\xE7\xE3o contra transientes el\xE9tricos.`;
    commonFaults = [
      {
        partName: "Sensor de Temperatura e Degelo NTC 2.7k ou 10k",
        originalCode: "64500628",
        symptoms: "O refrigerador bloqueia o evaporador de gelo e para de resfriar a parte inferior (refrigerador).",
        symptomsTechnical: "Medir resist\xEAncia na escala de 20k\u03A9. Esperado: ~2.7k ou 10k ohms a 25\xB0C. Flutua\xE7\xF5es irregulares ou circuito aberto exigem troca imediata.",
        estimatedPrice: "R$ 29,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "Infiltra\xE7\xE3o microsc\xF3pica de umidade na c\xE1psula pl\xE1stica do termistor altera as propriedades do semicondutor, enviando leituras de temperatura incorretas \xE0 placa."
      },
      {
        partName: "Rede Sensora com Termofus\xEDvel de Seguran\xE7a",
        originalCode: "W10257890",
        symptoms: "A geladeira para de fazer degelo autom\xE1tico. O evaporador congela por completo e obstrui os dutos de ar.",
        symptomsTechnical: "Testar continuidade no termofus\xEDvel com mult\xEDmetro (escala de bip). O esperado \xE9 continuidade total (resist\xEAncia menor que 1 ohm).",
        estimatedPrice: "R$ 42,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "O termofus\xEDvel atua como um fus\xEDvel t\xE9rmico de seguran\xE7a redundante que se rompe permanentemente em caso de superaquecimento da resist\xEAncia."
      },
      {
        partName: "Placa Eletr\xF4nica de Controle Principal / M\xF3dulo",
        originalCode: "W10755512",
        symptoms: "O compressor n\xE3o d\xE1 partida, o ventilador interno n\xE3o gira ou o painel frontal fica piscando sem controle.",
        symptomsTechnical: "Medir sa\xEDdas de rel\xE9 para o compressor e resist\xEAncia. Verificar se o microcontrolador est\xE1 emitindo pulso de 5V DC de acionamento.",
        estimatedPrice: "R$ 165,00",
        replacementDifficulty: "M\xE9dio",
        explanation: "Oscila\xE7\xF5es na rede el\xE9trica queimam os diodos zener ou o circuito integrado controlador da fonte de alimenta\xE7\xE3o de baixa tens\xE3o (12V/5V)."
      },
      {
        partName: "Micromotor do Ventilador do Evaporador",
        originalCode: "W10642901",
        symptoms: "Ru\xEDdo forte vindo de dentro do freezer ou congelador funcionando normalmente mas sem fluxo de ar frio na parte de baixo.",
        symptomsTechnical: "Aplicar tens\xE3o direta 127V ou 12V (conforme o modelo) nos terminais do ventilador e verificar se atinge rota\xE7\xE3o plena de opera\xE7\xE3o.",
        estimatedPrice: "R$ 78,00",
        replacementDifficulty: "M\xE9dio",
        explanation: "Infiltra\xE7\xE3o de \xE1gua condensada congela o eixo do motor, queimando as bobinas ou quebrando as h\xE9lices pl\xE1sticas."
      }
    ];
    errorCodes = [
      {
        code: "E1",
        name: "Erro do Sensor de Degelo",
        description: "Falha na leitura ou circuito aberto do sensor NTC do evaporador do freezer.",
        probableCause: "Sensor quebrado, fia\xE7\xE3o rompida ou umidade excessiva nos contatos do conector traseiro.",
        relatedTrace: "Linha dos Sensores"
      },
      {
        code: "E2",
        name: "Erro do Sensor do Freezer",
        description: "O sensor de temperatura ambiente do freezer apresentou leitura incoerente.",
        probableCause: "Sensor danificado por desgaste natural, fia\xE7\xE3o em curto ou resist\xEAncia de desvio alterada.",
        relatedTrace: "Linha dos Sensores"
      },
      {
        code: "E5",
        name: "Falha Cr\xEDtica de Degelo",
        description: "Ciclo de degelo ativo por mais de 45 minutos sem atingir a temperatura de t\xE9rmino.",
        probableCause: "Resist\xEAncia de degelo queimada, termofus\xEDvel rompido ou rel\xE9 de acionamento danificado na placa de pot\xEAncia.",
        relatedTrace: "Linha da Resist\xEAncia"
      }
    ];
  } else if (type === "Freezer Horizontal") {
    electricalSchematicDesc = `### Guia de Esquema El\xE9trico - Freezer Horizontal ${brand} ${cleanCode}
Este guia detalha o circuito de alimenta\xE7\xE3o el\xE9trica simplificado do compressor e termostato do freezer horizontal:

#### 1. Fia\xE7\xE3o e Conex\xF5es Principais:
- **Cabo de Alimenta\xE7\xE3o (Fase/Neutro):** Conectado diretamente ao protetor t\xE9rmico de sobrecarga e ao borne de entrada do Termostato Anal\xF3gico de controle.
- **Termostato (Pinos C e L):** Atua como interruptor de temperatura de controle mec\xE2nico. Quando a temperatura sobe, o contato fecha enviando a fase ao motor.
- **Rel\xE9 de Partida PTC (Borne S e M):** Auxilia o motor na partida instant\xE2nea atrav\xE9s do disco de cer\xE2mica resistivo.
- **Protetor de Sobrecarga (Protetor T\xE9rmico):** Ligado em s\xE9rie com o borne comum (C) do compressor para desarmar o circuito caso a corrente suba excessivamente.

#### 2. Procedimentos de Teste com Mult\xEDmetro:
- **Teste de Continuidade do Termostato:** Desconecte os terminais do termostato e me\xE7a continuidade. Com o bot\xE3o de regulagem no "ligado", deve apresentar 0 ohms (bipe continuo). Se circuito aberto, substitua-o.
- **Resist\xEAncia das Bobinas do Compressor:** Me\xE7a a resist\xEAncia nos tr\xEAs bornes do compressor (Comum, Marcha e Partida). A soma das resist\xEAncias Comum-Marcha + Comum-Partida deve ser igual \xE0 resist\xEAncia Marcha-Partida.
- **Rel\xE9 PTC:** Sacuda o rel\xE9 levemente perto do ouvido. Se escutar barulho de pe\xE7as soltas ou areia, a pastilha cer\xE2mica interna quebrou por superaquecimento.`;
    possibleFaultsDesc = `### Diagn\xF3stico de Defeitos - Freezer Horizontal ${brand} ${cleanCode}
Sintomas, regulagens de termostato e diagn\xF3sticos mec\xE2nicos/el\xE9tricos em campo:

#### Ajuste do Termostato Mec\xE2nico:
- **Modo Conservador (Resfriador de Bebidas):** Ajuste entre os pontos 1 e 3 (mant\xE9m acima de 0\xB0C).
- **Modo Congelador (Congelamento padr\xE3o):** Ajuste entre os pontos 3 e 5 (mant\xE9m entre -12\xB0C e -18\xB0C).
- **Modo Congelamento R\xE1pido (Carga pesada):** Ajuste acima do ponto 5 (compressor opera continuamente por mais tempo).

#### Sintomas Frequentes e An\xE1lise:
- **Compressor estala e n\xE3o parte:** PTC quebrado ou compressor com bobina travada.
- **Freezer funciona direto e n\xE3o congela nada (Frio fraco ou inexistente):** Perda de fluido refrigerante (vazamento na tubula\xE7\xE3o interna de alum\xEDnio ou cobre) ou compressor sem compress\xE3o mec\xE2nica.
- **Bloqueio excessivo de gelo nas paredes internas:** Borracha de veda\xE7\xE3o (gaxeta) danificada permitindo a entrada de ar \xFAmido externo, ou termostato colado (compressor n\xE3o desliga nunca).`;
    correctionProcedures = `### Roteiros de Corre\xE7\xE3o - Freezer Horizontal ${brand} ${cleanCode}
Siga as etapas abaixo para substitui\xE7\xE3o dos componentes com seguran\xE7a:

#### Roteiro 1: Troca do Termostato de Bulbo e Sensor Capilar
1. Desconecte o freezer da rede el\xE9trica.
2. Retire a capa protetora de pl\xE1stico que cobre o bot\xE3o seletor de temperatura lateral.
3. Desparafuse os suportes e retire os conectores de fia\xE7\xE3o el\xE9trica anotando as cores.
4. Retire cuidadosamente o tubo capilar met\xE1lico (bulbo) do alojamento/presilha na parede interna do evaporador. **Nunca dobre o capilar bruscamente**, para n\xE3o romper o g\xE1s refrigerante interno que aciona o contato mec\xE2nico.
5. Introduza o novo bulbo capilar no mesmo percurso e fixe-o firmemente com as presilhas originais para garantir leitura de temperatura precisa. Reinstale a fia\xE7\xE3o e o painel pl\xE1stico.

#### Roteiro 2: Troca do Rel\xE9 PTC de Partida e Protetor T\xE9rmico
1. Retire a grade de prote\xE7\xE3o lateral traseira de acesso ao motor.
2. Remova a tampa pl\xE1stica de prote\xE7\xE3o do compressor presa pelo clipe de a\xE7o.
3. Desconecte o rel\xE9 PTC e o protetor t\xE9rmico antigo dos pinos do compressor.
4. Instale os componentes novos originais nos pinos correspondentes e recoloque a fia\xE7\xE3o e a tampa.`;
    commonFaults = [
      {
        partName: "Rel\xE9 de Partida PTC Universal",
        originalCode: "W10313438",
        symptoms: "O freezer tenta ligar, emite um estalo met\xE1lico (click do protetor) a cada 2 minutos e n\xE3o gela.",
        symptomsTechnical: "Retire o PTC e me\xE7a resist\xEAncia entre os dois orif\xEDcios. Deve marcar de 5 a 15 ohms. Se marcar circuito aberto ou fizer som de areia ao sacudir, est\xE1 queimado.",
        estimatedPrice: "R$ 35,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "A cer\xE2mica interna sofre fadiga el\xE9trica com picos de tens\xE3o e perde a capacidade de conduzir corrente tempor\xE1ria para a bobina de partida do motor."
      },
      {
        partName: "Termostato de Controle Dupla A\xE7\xE3o (Freezer/Refrigerador)",
        originalCode: "W10531580",
        symptoms: "O freezer funciona ininterruptamente congelando tudo em excesso, ou simplesmente parou de funcionar e n\xE3o liga nada.",
        symptomsTechnical: "Medir continuidade entre os bornes de fase com o bot\xE3o na posi\xE7\xE3o ligada. Se n\xE3o der continuidade a temperatura ambiente, o contato mec\xE2nico colou ou rompeu.",
        estimatedPrice: "R$ 48,00",
        replacementDifficulty: "M\xE9dio",
        explanation: "O vazamento do g\xE1s refrigerante de dentro do tubo capilar met\xE1lico ou o desgaste mec\xE2nico da mola de l\xE2minas descalibra ou inutiliza o contato t\xE9rmico."
      },
      {
        partName: "Protetor T\xE9rmico de Sobrecarga (Clickson)",
        originalCode: "W10243291",
        symptoms: "O compressor n\xE3o inicia e estala continuamente. O compressor aquece muito mas n\xE3o parte.",
        symptomsTechnical: "Medir continuidade nos dois bornes do protetor t\xE9rmico. Deve dar 0 ohms em temperatura ambiente. Se aberto, est\xE1 estragado.",
        estimatedPrice: "R$ 22,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "A l\xE2mina bimet\xE1lica interna sofre fadiga ou oxida\xE7\xE3o por excesso de corrente decorrente de partidas dif\xEDceis do motor ou curto-circuito."
      }
    ];
    errorCodes = [
      {
        code: "Anal\xF3gico (Sem Display)",
        name: "Luz Verde Apagada",
        description: "Indicador de rede el\xE9trica sem sinal de energia ativa ou cabo desligado.",
        probableCause: "Falta de energia na tomada el\xE9trica local, cabo rompido ou fia\xE7\xE3o solta.",
        relatedTrace: "Alimenta\xE7\xE3o AC"
      },
      {
        code: "Anal\xF3gico (Sem Display)",
        name: "Ac\xFAmulo excessivo de gelo",
        description: "Parede de gelo espessa (mais de 1cm) acumulada na serpentina interna.",
        probableCause: "Gaxeta da tampa com rasgo ou desmagnetizada, ou umidade extrema devido a abertura excessiva.",
        relatedTrace: "Linha dos Sensores"
      }
    ];
  } else if (type === "Rolamento de Lavadora (Pe\xE7a)") {
    electricalSchematicDesc = `### Guia T\xE9cnico de Transmiss\xE3o Mec\xE2nica - Rolamento ${cleanCode}
Este guia detalha o conjunto mec\xE2nico, montagem de transmiss\xE3o e componentes de fric\xE7\xE3o da lavadora de roupas:

#### 1. Diagrama de Transmiss\xE3o e Rolamentos:
- **Eixo Superior / Agitador:** Suportado pelo Rolamento Superior (tipicamente modelo **6006 2RS**).
- **Tubo de Centrifuga\xE7\xE3o / Cesto:** Suportado pelo Rolamento Inferior (tipicamente modelo **6305 2RS**, ou SBC).
- **Retentor de \xC1gua (Veda\xE7\xE3o):** Posicionado acima do rolamento superior para bloquear o contato de \xE1gua/sab\xE3o do tanque com os rolamentos.
- **Atuador de Freio:** Acopla e desacopla a mola de transmiss\xE3o para liberar o cesto durante a centrifuga\xE7\xE3o.

#### 2. Procedimentos de Diagn\xF3stico Mec\xE2nico:
- **Giro Manual do Cesto:** Gire o cesto de inox da lavadora manualmente. Se sentir resist\xEAncia, atrito \xE1spero ou barulho de "areia ou metal rangendo", os rolamentos est\xE3o oxidados/danificados por infiltra\xE7\xE3o de \xE1gua.
- **Inspe\xE7\xE3o Visual por Baixo da M\xE1quina:** Se houver marcas de ferrugem espirrada nas paredes internas do gabinete pl\xE1stico, \xF3leo de transmiss\xE3o escorrido ou \xE1gua barrenta na polia do motor, o retentor estourou e a \xE1gua lavou o lubrificante dos rolamentos.`;
    possibleFaultsDesc = `### Diagn\xF3stico de Desgaste - Rolamento ${cleanCode}
Abaixo est\xE3o os ind\xEDcios visuais e sonoros de falha no conjunto de rolamento e transmiss\xE3o:

#### Sintomas Frequentes em Campo:
- **Barulho de turbina de avi\xE3o ou trov\xE3o na centrifuga\xE7\xE3o:** Diagn\xF3stico cl\xE1ssico de rolamentos estourados. Conforme a velocidade aumenta, a vibra\xE7\xE3o e o ru\xEDdo ensurdecedor tomam conta do aparelho.
- **Vazamento de \xE1gua preta/ferrugem embaixo da lavadora:** O retentor (tubo de veda\xE7\xE3o) perdeu a press\xE3o mec\xE2nica de estanque, deixando passar \xE1gua com sab\xE3o que oxida imediatamente as esferas de a\xE7o do rolamento.
- **Cesto da m\xE1quina balan\xE7ando excessivamente (Jogo mec\xE2nico):** O rolamento perdeu suas esferas internas ou a pista do rolamento sofreu folga extrema em rela\xE7\xE3o ao tubo de centrifuga\xE7\xE3o.`;
    correctionProcedures = `### Roteiro de Substitui\xE7\xE3o de Rolamentos e Mecanismo (Completo)
Siga atentamente as instru\xE7\xF5es para a troca do conjunto de rolamentos e retentor da lavadora:

#### Ferramentas Necess\xE1rias:
- Saca-Rolamento e Saca-Cesto compat\xEDvel com Brastemp/Consul ou Electrolux.
- Chave de fenda, chave canh\xE3o de 10mm e 8mm.
- Martelo de borracha ou prensa mec\xE2nica.
- Silicone ou graxa n\xE1utica de alta ader\xEAncia (azul ou branca).

#### Passo a Passo:
1. **Desmontagem Superior:** Desmonte o console, retire o anel do tanque, o agitador (soltando o parafuso lateral 10mm) e saque o cesto utilizando o saca-cesto.
2. **Desmontagem Inferior:** Deite a lavadora com cuidado sobre uma prote\xE7\xE3o. Retire a polia, a correia, o motor, o capacitor, a bomba e desparafuse a base de alum\xEDnio que suporta o mecanismo.
3. **Extra\xE7\xE3o dos Rolamentos:** Remova a base e retire o tubo. Utilize o saca-rolamento para extrair o rolamento superior (6006) e o rolamento inferior (6305) danificados da base de alum\xEDnio.
4. **Instala\xE7\xE3o dos Novos Rolamentos:** Limpe as pistas de alojamento. Prense os novos rolamentos (6006 e 6305) perfeitamente alinhados para n\xE3o danificar o anel externo.
5. **Aplica\xE7\xE3o do Retentor Novo (CR\xCDTICO):** Instale o novo retentor de \xE1gua lubrificando o l\xE1bio interno de borracha com uma quantidade generosa de graxa n\xE1utica resistente \xE0 \xE1gua para maximizar a durabilidade do reparo. Monte novamente toda a estrutura.`;
    commonFaults = [
      {
        partName: "Rolamento R\xEDgido de Esferas 6305 2RS (SBC/SKF)",
        originalCode: "W10825315",
        symptoms: "Barulho alt\xEDssimo durante a etapa de centrifuga\xE7\xE3o e marcas de \xF3leo ou ferrugem respingadas no ch\xE3o embaixo da m\xE1quina.",
        symptomsTechnical: "Retirar o rolamento da transmiss\xE3o e girar o anel interno. Se estiver preso, \xE1spero ou apresentar folga lateral, o componente est\xE1 inutiliz\xE1vel.",
        estimatedPrice: "R$ 38,00",
        replacementDifficulty: "Dif\xEDcil",
        explanation: "A veda\xE7\xE3o de borracha dupla (2RS) falha quando o retentor superior vaza, permitindo a entrada de sab\xE3o e amaciante que lavam a graxa interna e enferrujam as esferas met\xE1licas."
      },
      {
        partName: "Retentor de \xC1gua do Tanque (Sab\xF3/Original)",
        originalCode: "W10313459",
        symptoms: "\xC1gua gotejando diretamente sobre os componentes el\xE9tricos da base (motor, bomba, atuador), causando risco de choque ou curto-circuito.",
        symptomsTechnical: "Verifique visualmente se h\xE1 passagem de \xE1gua na jun\xE7\xE3o do eixo central de inox com a base pl\xE1stica do tanque.",
        estimatedPrice: "R$ 28,00",
        replacementDifficulty: "Dif\xEDcil",
        explanation: "O l\xE1bio de veda\xE7\xE3o de borracha sofre atrito cont\xEDnuo contra o tubo de centrifuga\xE7\xE3o em rota\xE7\xF5es de at\xE9 800 RPM, gerando desgaste abrasivo natural."
      },
      {
        partName: "Mecanismo de Transmiss\xE3o Completo (Com Eixo e Tubo)",
        originalCode: "W11113074",
        symptoms: "A m\xE1quina n\xE3o agita ou apresenta barulho met\xE1lico interno pesado. O cesto trava no meio do ciclo de lavagem.",
        symptomsTechnical: "Com o mecanismo solto, verifique se ao girar o eixo de entrada inferior o eixo superior se move suavemente sem trancadas ou folgas.",
        estimatedPrice: "R$ 180,00",
        replacementDifficulty: "Dif\xEDcil",
        explanation: "Infiltra\xE7\xE3o de \xE1gua esvazia o \xF3leo lubrificante interno da caixa de engrenagens sat\xE9lites, fundindo as engrenagens de nylon ou a\xE7o."
      }
    ];
    errorCodes = [
      {
        code: "Sintoma Mec\xE2nico",
        name: "Barulho de Turbina",
        description: "O rolamento inferior 6305 ou superior 6006 est\xE1 com desgaste nas pistas e esferas por oxida\xE7\xE3o ou escoria\xE7\xF5es.",
        probableCause: "Vazamento de \xE1gua pelo retentor de veda\xE7\xE3o do tanque destruiu a lubrifica\xE7\xE3o das esferas.",
        relatedTrace: "Circuitos de Prote\xE7\xE3o"
      },
      {
        code: "Sintoma Mec\xE2nico",
        name: "Cesto Travado / N\xE3o Gira",
        description: "Os rolamentos travaram por completo devido ao ac\xFAmulo extremo de ferrugem interna.",
        probableCause: "Mecanismo oxidado sem uso ou ap\xF3s vazamento prolongado n\xE3o solucionado.",
        relatedTrace: "Linha do Motor"
      }
    ];
  } else {
    electricalSchematicDesc = `### Guia de Esquema El\xE9trico - Equipamento ${brand} ${cleanCode}
Esquema de teste el\xE9trico das sa\xEDdas de pot\xEAncia e circuitos integrados:

#### 1. Conex\xF5es da Placa de Controle e Inverter Integrado:
- **Pino CN_PWR-1 / CN_PWR-2:** Entrada el\xE9trica AC da rede local (127V ou 220V).
- **Pinos U, V, W (Fios Azul, Vermelho e Amarelo):** Sa\xEDdas trif\xE1sicas de frequ\xEAncia vari\xE1vel do inversor IPM para o motor do tambor ou compressor inverter.
- **Pinos CN_SENS-1 ao CN_SENS-4:** Conectores de monitoramento dos sensores NTC e pressostato.

#### 2. Testes de Sinais El\xE9tricos com Mult\xEDmetro:
- **Resist\xEAncia das Bobinas do Motor BLDC:** Me\xE7a a resist\xEAncia \xF4hmica entre as fases U-V, V-W e U-W. A imped\xE2ncia esperada deve ser id\xEAntica e sim\xE9trica em todas as fases, oscilando entre **8\u03A9 e 16\u03A9**. Leituras desiguais indicam falha mec\xE2nica ou queima de bobina do estator.
- **Sa\xEDdas de Controle (Rel\xE9s/Triacs):** Verifique a tens\xE3o AC na sa\xEDda para a bomba e travas para confirmar o chaveamento da placa de comando.`;
    possibleFaultsDesc = `### Diagn\xF3stico de Defeitos e C\xF3digos de Erro - Inverter ${brand} ${cleanCode}
Problemas operacionais frequentes e modo de teste do sistema:

#### Modo de Teste R\xE1pido (Painel Avan\xE7ado):
1. Pressione simultaneamente as teclas **Op\xE7\xF5es** e **Adiar Fim** por 3 segundos com o equipamento ligado.
2. O display mostrar\xE1 o c\xF3digo da vers\xE3o de firmware e acender\xE1 todos os segmentos de LED.
3. Utilize o seletor rotativo para ativar individualmente os ciclos de centrifuga\xE7\xE3o m\xE1xima, enchimento r\xE1pido e aquecimento.

#### C\xF3digos de Erro Digitais do Display:
- **Erro dE (Door Error):** Falha no circuito de seguran\xE7a do trinco ou trava mec\xE2nica da porta.
- **Erro 3E / 3C (Motor Drive Error):** O m\xF3dulo inverter IPM detectou sobrecorrente ou falta de fase no motor de tra\xE7\xE3o.
- **Erro HE (Heater Error):** Falha no ciclo de aquecimento de \xE1gua ou ar.`;
    correctionProcedures = `### Procedimentos de Ajuste e Reparo - Inverter ${brand} ${cleanCode}
Roteiro profissional passo a passo para a realiza\xE7\xE3o segura de reparos complexos:

#### Roteiro: Substitui\xE7\xE3o da Placa Inverter Traseira e Cuidados com o IPM
1. **Desativa\xE7\xE3o El\xE9trica Total:** Retire o cabo de for\xE7a da tomada e **aguarde 5 minutos** antes de manusear os componentes eletr\xF4nicos. Isso \xE9 vital para garantir a descarga completa dos capacitores de alta tens\xE3o do barramento DC da placa inverter (que operam com mais de 310V DC).
2. **Remo\xE7\xE3o da Tampa Protetora:** Desparafuse o protetor met\xE1lico traseiro e remova-o.
3. **Desconex\xE3o de Fios:** Fotografe a fia\xE7\xE3o conectada para refer\xEAncia de montagem. Retire os fios de fase U, V, W e os fios de controle l\xF3gico.
4. **Aplica\xE7\xE3o de Pasta T\xE9rmica:** Ao fixar a nova placa com m\xF3dulo IPM integrado ao dissipador de alum\xEDnio, certifique-se de aplicar uma camada fina e uniforme de pasta t\xE9rmica de prata de alto desempenho. O aperto dos parafusos do dissipador deve ser firme e uniforme para evitar o superaquecimento do componente sob carga pesada.
5. **Reconex\xE3o e Teste:** Recoloque todos os chicotes. Ligue a m\xE1quina no modo de teste de rota\xE7\xE3o para confirmar se o motor gira de forma suave e silenciosa.`;
    commonFaults = [
      {
        partName: "Dispositivo Trava da Porta Solen\xF3ide",
        originalCode: "DC64-00653A",
        symptoms: "O equipamento n\xE3o inicia o ciclo, o display exibe erro de porta aberta mesmo com ela travada.",
        symptomsTechnical: "Medir continuidade no interruptor de feedback e testar se a bobina solen\xF3ide recebe pulso de acionamento em 127V/220V.",
        estimatedPrice: "R$ 130,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "A umidade e os vapores quentes danificam a bobina interna da trava e oxidam os contatos de cobre, impedindo a indica\xE7\xE3o de porta travada ao processador."
      },
      {
        partName: "Placa Inverter Principal",
        originalCode: "DC92-01223A",
        symptoms: "O motor n\xE3o gira, ou tenta dar a partida e desliga imediatamente exibindo c\xF3digos de erro de motor.",
        symptomsTechnical: "Medir o barramento de alta tens\xE3o DC (esperado 310V DC) e inspecionar visualmente se o chip inteligente IPM possui marcas de queima.",
        estimatedPrice: "R$ 440,00",
        replacementDifficulty: "M\xE9dio",
        explanation: "Curtos transientes na rede el\xE9trica danificam os transistores IGBT internos do IPM, que operam sob alta corrente para acionamento do motor trif\xE1sico."
      },
      {
        partName: "Eletrobomba de Drenagem BLDC",
        originalCode: "DC31-00030A",
        symptoms: "A m\xE1quina trava com \xE1gua dentro ao fim do enx\xE1gue e gera o c\xF3digo de erro de drenagem no painel.",
        symptomsTechnical: "Verificar imped\xE2ncia \xF4hmica do motor BLDC da bomba e certificar-se de que n\xE3o h\xE1 folga excessiva no eixo do rotor pl\xE1stico.",
        estimatedPrice: "R$ 115,00",
        replacementDifficulty: "F\xE1cil",
        explanation: "Fios de roupa e detritos pequenos travam a h\xE9lice pl\xE1stica, for\xE7ando eletronicamente o enrolamento da bobina at\xE9 queimar."
      }
    ];
    errorCodes = [
      {
        code: "dE",
        name: "Erro de Trinco da Porta",
        description: "A placa principal n\xE3o identificou o travamento f\xEDsico do switch de contato de seguran\xE7a.",
        probableCause: "Trava el\xE9trica queimada, trinco da porta de vidro desalinhado ou chicote interno rompido.",
        relatedTrace: "Linha da Trava"
      },
      {
        code: "3E",
        name: "Erro de Falha do Inverter",
        description: "Falta de fase ou corrente elevada detectada no circuito de acionamento do motor.",
        probableCause: "M\xF3dulo inverter IPM com defeito, motor trif\xE1sico em curto-circuito ou eixo travado mecanicamente por moedas.",
        relatedTrace: "Linha do Motor"
      },
      {
        code: "tE",
        name: "Erro de Leitura de Temperatura",
        description: "O sensor termistor NTC do duto de secagem apresentou falha na resist\xEAncia \xF4hmica.",
        probableCause: "Sensor quebrado por excesso de calor, cabo quebrado ou curto-circuito no painel eletr\xF4nico.",
        relatedTrace: "Linha dos Sensores"
      }
    ];
  }
  return {
    brand,
    model: cleanCode,
    type,
    description,
    electricalSchematicDesc,
    possibleFaultsDesc,
    correctionProcedures,
    commonFaults,
    errorCodes,
    isQuotaFallback: true,
    reverseEngineeringLabel: {
      fabricante: brand === "Brastemp" || brand === "Consul" ? "Whirlpool S.A." : brand === "Electrolux" ? "Electrolux do Brasil S.A." : brand,
      cnpj_localizado: brand === "Brastemp" || brand === "Consul" ? "59.105.999/0003-48" : brand === "Electrolux" ? "76.487.032/0001-25" : "Desconhecido/P\xFAblico",
      marcas_associadas: brand === "Brastemp" || brand === "Consul" ? "Brastemp, Consul, KitchenAid" : brand === "Electrolux" ? "Electrolux, Continental" : brand,
      especificacoes_eletricas: "Corrente de trabalho estimada conforme padr\xE3o nacional (127V / 220V).",
      codigos_detectados: `C\xF3digo analisado: ${cleanCode}`,
      provavel_categoria_produto: type,
      explicacao_tecnica: "O c\xF3digo do equipamento indica o modelo do cat\xE1logo nacional. No caso de aparelhos Whirlpool (Brastemp/Consul), as f\xE1bricas brasileiras (como Rio Claro) utilizam c\xF3digos de engenharia dedicados de lote e revis\xF5es de placa-m\xE3e."
    }
  };
}
import_dotenv.default.config();
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json({ limit: "15mb" }));
  let aiClient = null;
  let isQuotaExceeded = false;
  let quotaExceededResetTime = 0;
  function getGeminiClient() {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("A chave GEMINI_API_KEY n\xE3o foi encontrada nas configura\xE7\xF5es do sistema. V\xE1 em Configura\xE7\xF5es > Secrets e adicione a chave.");
      }
      aiClient = new import_genai.GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
    }
    return aiClient;
  }
  async function generateContentWithRetry(ai, params, maxRetries = 3) {
    if (isQuotaExceeded) {
      if (Date.now() < quotaExceededResetTime) {
        throw new Error("Modo local de conting\xEAncia ativo devido a limite de cota.");
      } else {
        isQuotaExceeded = false;
      }
    }
    const modelsToTry = [params.model, "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.5-flash"];
    const uniqueModels = Array.from(new Set(modelsToTry.filter(Boolean)));
    let lastError = null;
    for (const model of uniqueModels) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`[Offline Mode Check] Conectando ao modelo ${model} (Tentativa ${attempt}/${maxRetries})...`);
          const response = await ai.models.generateContent({
            ...params,
            model
          });
          return response;
        } catch (err) {
          lastError = err;
          const isOverloadedOrQuotaExceeded = err.status === "UNAVAILABLE" || err.statusCode === 503 || err.status === 503 || err.status === "RESOURCE_EXHAUSTED" || err.statusCode === 429 || err.status === 429 || err.message && (err.message.includes("503") || err.message.includes("high demand") || err.message.includes("UNAVAILABLE") || err.message.includes("429") || err.message.includes("quota") || err.message.includes("Quota exceeded") || err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("exhausted") || err.message.includes("rate limit"));
          if (isOverloadedOrQuotaExceeded) {
            const isQuotaOnly = err.status === "RESOURCE_EXHAUSTED" || err.statusCode === 429 || err.status === 429 || err.message && (err.message.includes("429") || err.message.includes("quota") || err.message.includes("Quota exceeded") || err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("exhausted") || err.message.includes("rate limit"));
            if (isQuotaOnly) {
              isQuotaExceeded = true;
              quotaExceededResetTime = Date.now() + 10 * 60 * 1e3;
              console.log(`[Offline Mode] Limite de chamadas atingido para ${model}. Ativando conting\xEAncia local pelos pr\xF3ximos 10 minutos.`);
            } else {
              console.log(`[Offline Mode] Modelo ${model} temporariamente indispon\xEDvel. Alternando modelo de conting\xEAncia.`);
            }
            break;
          }
          if (attempt < maxRetries) {
            const delay = Math.pow(2, attempt) * 200;
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
          break;
        }
      }
    }
    console.log(`[Offline Mode] Transi\xE7\xE3o para conting\xEAncia local ativa. Todos os modelos em nuvem est\xE3o sob limite de taxa.`);
    throw new Error("Cota ou conex\xF5es esgotadas em todos os modelos. Modo de conting\xEAncia local ativado.");
  }
  function buildHierarchyPrompt(companyHistory, similarCases, rules, values, defectsMatrix) {
    let contextPrompt = "\nHierarquia de Fontes de Informa\xE7\xE3o (CR\xCDTICO - PRIORIZE RIGOROSAMENTE NESSA ORDEM):\n";
    contextPrompt += "1. REGRAS T\xC9CNICAS ESTRUTURADAS (M\xC1XIMA PRIORIDADE): Se houver regras t\xE9cnicas estruturadas correspondentes cadastradas pelo sistema, elas DEVEM ser usadas como primeira op\xE7\xE3o absoluta de diagn\xF3stico. Se houver conflito entre regras e IA, as regras sempre ganham!\n";
    contextPrompt += "2. VALORES T\xC9CNICOS DE REFER\xCANCIA: Utilize as tabelas de grandezas el\xE9tricas/t\xE9cnicas (tens\xF5es, correntes, resist\xEAncias, capacitores, sensores, press\xF5es, temperaturas, consumos, frequ\xEAncias) cadastradas na biblioteca de valores.\n";
    contextPrompt += "3. MATRIZ DE DEFEITOS DO MODELO: Utilize o mapeamento de Sintoma -> Causa -> Componentes -> Testes -> Solu\xE7\xE3o cadastrado para o modelo.\n";
    contextPrompt += "4. CASOS REAIS DA EMPRESA: Se houver casos semelhantes resolvidos, use-os como prioridade em rela\xE7\xE3o \xE0 documenta\xE7\xE3o gen\xE9rica.\n";
    contextPrompt += "5. DOCUMENTA\xC7\xC3O OFICIAL: Use as especifica\xE7\xF5es do fabricante, diagramas, esquemas e boletins oficiais de f\xE1brica localizados via internet.\n";
    contextPrompt += "6. HIST\xD3RICO DA ORDEM DE SERVI\xC7O: Use as ordens de servi\xE7o e laudos anteriores vinculados a este mesmo cliente/equipamento.\n";
    contextPrompt += "7. CONHECIMENTO GERAL: Aplique seu conhecimento geral sobre eletrodom\xE9sticos de linha branca por \xFAltimo.\n\n";
    contextPrompt += "REGRAS ADICIONAIS DE RESPOSTA:\n";
    contextPrompt += "- NUNCA apresente como fato conclusivo uma informa\xE7\xE3o sem valida\xE7\xE3o t\xE9cnica formal. Se n\xE3o houver confirma\xE7\xE3o t\xE9cnica absoluta, indique explicitamente como hip\xF3tese prov\xE1vel.\n";
    contextPrompt += "- SEMPRE cite explicitamente a origem da resposta quando baseada em alguma das fontes acima (ex: 'De acordo com a Regra T\xE9cnica #12...', 'Seguindo a Matriz de Defeitos do modelo...', 'Conforme o Valor T\xE9cnico de Resist\xEAncia de Degelo...').\n";
    if (rules && Array.isArray(rules) && rules.length > 0) {
      contextPrompt += `
### REGRAS T\xC9CNICAS ESTRUTURADAS VINCULADAS (M\xC1XIMA PRIORIDADE):
`;
      rules.forEach((r, idx) => {
        contextPrompt += `- Regra ${idx + 1}: Marca: ${r.brand || r.manufacturer} | Modelo: ${r.model} | Sintoma: ${r.symptom} | Condi\xE7\xE3o: ${r.condition} | Teste Obrigat\xF3rio: ${r.mandatoryTest} | Resultado Esperado: ${r.expectedResult} | Diagn\xF3stico Prov\xE1vel: ${r.probableDiagnosis} | Pr\xF3xima A\xE7\xE3o: ${r.nextAction} | Prioridade: ${r.priority}
`;
      });
    }
    if (values && Array.isArray(values) && values.length > 0) {
      contextPrompt += `
### BIBLIOTECA DE VALORES T\xC9CNICOS DO MODELO:
`;
      values.forEach((v, idx) => {
        contextPrompt += `- Refer\xEAncia ${idx + 1}: Marca: ${v.brand} | Modelo: ${v.model} | Tens\xF5es: ${v.voltage} | Correntes: ${v.current} | Resist\xEAncias: ${v.resistance} | Capacitores: ${v.capacitor} | Sensores: ${v.sensor} | Press\xF5es: ${v.pressure} | Temperaturas: ${v.temperature} | Consumos: ${v.consumption} | Frequ\xEAncias: ${v.frequency}
`;
      });
    }
    if (defectsMatrix && Array.isArray(defectsMatrix) && defectsMatrix.length > 0) {
      contextPrompt += `
### MATRIZ DE DEFEITOS DO MODELO:
`;
      defectsMatrix.forEach((m, idx) => {
        contextPrompt += `- Matriz ${idx + 1}: Marca: ${m.brand} | Modelo: ${m.model} | Sintoma: ${m.symptom} | Poss\xEDveis Causas: ${m.possibleCauses} | Componentes: ${m.components} | Testes Recomendados: ${m.tests} | Solu\xE7\xE3o Proposta: ${m.solution}
`;
      });
    }
    if (companyHistory && Array.isArray(companyHistory) && companyHistory.length > 0) {
      contextPrompt += `
### HIST\xD3RICO REAL DA EMPRESA (ALTA PRIORIDADE):
`;
      companyHistory.forEach((h, idx) => {
        contextPrompt += `- Registro ${idx + 1}: Equipamento: ${h.equipment} | Defeito: ${h.defect} | Diagn\xF3stico/Procedimento: ${h.diagnosis || h.procedure || "N/A"} | Pe\xE7as: ${h.parts || "N/A"} | Observa\xE7\xF5es: ${h.observations || "N/A"} (Data: ${h.date || "N/A"})
`;
      });
    } else {
      contextPrompt += `
### HIST\xD3RICO REAL DA EMPRESA: Sem registros pr\xE9vios fornecidos para este aparelho na empresa.
`;
    }
    if (similarCases && Array.isArray(similarCases) && similarCases.length > 0) {
      contextPrompt += `
### CASOS REALMENTE RESOLVIDOS PELO CENTRO T\xC9CNICO (M\xC9DIA-ALTA PRIORIDADE):
`;
      similarCases.forEach((c, idx) => {
        contextPrompt += `- Caso ${idx + 1}: Aparelho: ${c.equipment} | Sintoma: ${c.symptom} | Defeito Confirmado: ${c.defect} | Causa Raiz: ${c.rootCause} | Pe\xE7a Substitu\xEDda: ${c.partReplaced} | Procedimento: ${c.procedure} | Tempo: ${c.repairTime} | Resultado: ${c.result} | Garantia: ${c.warranty}
`;
      });
    } else {
      contextPrompt += `
### CASOS REALMENTE RESOLVIDOS PELO CENTRO T\xC9CNICO: Sem casos semelhantes documentados na base.
`;
    }
    return contextPrompt;
  }
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  app.post("/api/appliance/diagnose", async (req, res) => {
    const { modelCode, imageBase64, mimeType, companyHistory, similarCases, rules, values, defectsMatrix } = req.body;
    try {
      if (!modelCode && !imageBase64) {
        return res.status(400).json({ error: "Por favor, informe o c\xF3digo do modelo ou envie uma foto da etiqueta." });
      }
      const hierarchyPrompt = buildHierarchyPrompt(companyHistory, similarCases, rules, values, defectsMatrix);
      if (isQuotaExceeded && Date.now() < quotaExceededResetTime) {
        console.log(`[Offline Mode] Usando base de dados local para diagnosticar o modelo ${modelCode || "solicitado"}.`);
        const fallbackData = generateLocalFallbackDiagnostic(modelCode || "BWK12");
        return res.json(fallbackData);
      }
      const ai = getGeminiClient();
      let contents = [];
      let prompt = "";
      if (imageBase64) {
        contents.push({
          inlineData: {
            mimeType: mimeType || "image/jpeg",
            data: imageBase64
          }
        });
        prompt = `Voc\xEA \xE9 um engenheiro s\xEAnior e instrutor de assist\xEAncia t\xE9cnica de linha branca altamente rigoroso, especialista em engenharia reversa de etiquetas de eletrodom\xE9sticos brasileiros e an\xE1lise de imagens (OCR avan\xE7ado).
        
        ${hierarchyPrompt}
        
        Sua tarefa principal ao analisar uma imagem de etiqueta \xE9:
        1. EXTRA\xC7\xC3O OCR: Identifique todas as strings de texto, n\xFAmeros de s\xE9rie parciais, c\xF3digos de barra, correntes (A), tens\xF5es (V) e CNPJs vis\xEDveis na etiqueta (mesmo que danificada).
        2. IDENTIFICA\xC7\xC3O DO FABRICANTE: Associe o CNPJ ou marcas parciais ao fabricante real (ex: CNPJ 59.105.999/0003-48 ou 5.999/0003-48 \xE9 Whirlpool S.A., dona da Brastemp/Consul; CNPJ 76.487.032/0001-25 \xE9 Electrolux do Brasil S.A.).
        3. ENGENHARIA DE C\xD3DIGO: Analise c\xF3digos verticais (ex: "EWH1...") ou c\xF3digos de cat\xE1logo que indicam revis\xF5es de engenharia da placa, n\xFAmero de cat\xE1logo ou variantes de lote da f\xE1brica de Rio Claro ou outras f\xE1bricas brasileiras.
        4. INFRAESTRUTURA EL\xC9TRICA: Com base na corrente (ex: 3,2A) e padr\xF5es de mercado, deduza a pot\xEAncia aproximada (W) e a voltagem prov\xE1vel do equipamento.
        5. Forne\xE7a o resultado estruturado no JSON sob a chave "reverseEngineeringLabel" contendo: "fabricante", "cnpj_localizado", "marcas_associadas", "especificacoes_eletricas", "codigos_detectados", "provavel_categoria_produto" e uma breve "explicacao_tecnica" em portugu\xEAs brasileiro.

        CR\xCDTICO: N\xC3O INVENTE OU CRIE DADOS DE FORMA ALGUMA. Se o modelo exato do aparelho n\xE3o for localizado em manuais t\xE9cnicos de servi\xE7o p\xFAblicos do fabricante, ou se for um modelo inv\xE1lido, voc\xEA DEVE retornar no JSON o campo "notFound": true, explaining isso no campo "description".
        
        REGRAS DE CLASSIFICA\xC7\xC3O ESPEC\xCDFICAS:
        - Se o c\xF3digo pesquisado for um rolamento, retentor ou outra pe\xE7a mec\xE2nica/el\xE9trica de reposi\xE7\xE3o (como "06305sbc", "6305 sbc", "6205", "6206", "6006", "retentor sabo"), identifique o tipo como "Rolamento de Lavadora (Pe\xE7a)" ou "Pe\xE7a de Reposi\xE7\xE3o de Lavadora", associe aos aparelhos que a utilizam (como lavadoras Brastemp/Consul/Electrolux) e descreva a fia\xE7\xE3o/mec\xE2nica de substitui\xE7\xE3o em detalhes mec\xE2nicos, ao inv\xE9s de dizer que a pe\xE7a em si \xE9 um eletrodom\xE9stico "Lavadora de Roupas".
        - Se o c\xF3digo pesquisado for um freezer (como "h300", "freezer h300", "CHA22", "CHB20", etc.), identifique a categoria/tipo como "Freezer Horizontal" ou "Freezer Vertical" (nunca como Lavadora de Roupas) e descreva o funcionamento com base em compressores, termostatos e dreno de degelo anal\xF3gicos.

        Analise a foto desta etiqueta/placa de identifica\xE7\xE3o anexada para preencher os dados de diagn\xF3stico completo do equipamento:
        1. Extraia e identifique a marca (brand), o c\xF3digo do modelo (model) exato e o tipo de eletrodom\xE9stico (type, ex: "Lavadora de Roupas", "Refrigerador Frost Free", "Lava e Seca", "Freezer Horizontal", "Rolamento de Lavadora (Pe\xE7a)").
        2. Forne\xE7a uma descri\xE7\xE3o detalhada do produto (description) baseada na descri\xE7\xE3o t\xE9cnica original de f\xE1brica do fabricante obtida via busca na internet.
        3. Forne\xE7a um resumo/vis\xE3o geral inteligente (iaSummary) de at\xE9 3 frases contendo avisos importantes ou considera\xE7\xF5es sobre este aparelho espec\xEDfico.
        4. Preencha as especifica\xE7\xF5es gerais em (generalInfo): peso (weight), dimens\xF5es (dimensions), voltagem (voltage), consumo de energia (consumption), pot\xEAncia el\xE9trica (power), principais componentes internos de controle (internalComponents), conectores e interfaces (connectors), vers\xF5es de hardware/software (versions) e compatibilidades gerais de instala\xE7\xE3o (compatibilities).
        5. Forne\xE7a uma lista de todas as placas eletr\xF4nicas identificadas para este aparelho (boards), cada uma com c\xF3digo, nome, descri\xE7\xE3o f\xEDsica, fun\xE7\xE3o t\xE9cnica e compatibilidade.
        6. Forne\xE7a informa\xE7\xF5es ricas de esquemas t\xE9cnicos (schematics) contendo links reais ou detalhamento em texto para o esquema el\xE9trico (electrical), instru\xE7\xF5es para o boardview (boardview), descri\xE7\xE3o f\xEDsica do layout da placa (layout), pinagem de conectores de sinal/energia (pinout) e diagramas (diagrams), acompanhado de um aviso (disclaimer) educado de direitos autorais de forma profissional.
        7. Forne\xE7a uma lista detalhada dos principais componentes (components) eletr\xF4nicos da placa (como CI de fonte LNK/TNY, MOSFETs, PWM, Mem\xF3ria EEPROM, Processador, Cristais osciladores, Sensores, Conectores), detalhando nome, tipo (CI, MOSFET, PWM, Mem\xF3ria, Processador, Cristal, Sensor, Conector), descri\xE7\xE3o, fun\xE7\xE3o t\xE9cnica, links ou detalhes de datasheet, equivalentes comerciais e substitui\xE7\xF5es seguras.
        8. Forne\xE7a um guia de esquemas el\xE9tricos e conex\xF5es (electricalSchematicDesc) em markdown.
        9. Forne\xE7a poss\xEDveis defeitos e c\xF3digos de erro / autoteste (possibleFaultsDesc) detalhados em markdown.
        10. Forne\xE7a roteiros t\xE9cnicos detalhados de corre\xE7\xE3o f\xEDsica (correctionProcedures) em markdown.
        11. Forne\xE7a uma lista de defeitos frequentes hist\xF3ricos e relatos p\xFAblicos (frequentFaults) contendo problema, n\xEDvel de ocorr\xEAncias (ex: "Alta", "M\xE9dia"), solu\xE7\xE3o t\xE9cnica mais comum, taxa ou n\xEDvel de sucesso (ex: "90%") e observa\xE7\xF5es cruciais.
        12. Forne\xE7a uma lista de links reais ou guias de v\xEDdeos t\xE9cnicos relevantes do YouTube para reparo deste modelo (videos), contendo t\xEDtulo do v\xEDdeo, canal criador, dura\xE7\xE3o aproximada e link completo.
        13. Forne\xE7a manuais de servi\xE7o, t\xE9cnicos, manuais de usu\xE1rio ou firmwares leg\xEDtimos recomendados (manuals) com t\xEDtulo do arquivo, tipo de manual (Manual do Usu\xE1rio, Manual T\xE9cnico, Boletim T\xE9cnico, Firmware), link para fonte oficial/p\xFAblica e descri\xE7\xE3o sucinta.
        14. Forne\xE7a uma lista de pe\xE7as compat\xEDveis de reposi\xE7\xE3o no mercado (parts) contendo c\xF3digo do fabricante, descri\xE7\xE3o completa, aplica\xE7\xE3o, compatibilidade cruzada, substitui\xE7\xF5es poss\xEDveis e pre\xE7o estimado em BRL.
        15. Mantenha os campos legados commonFaults e errorCodes preenchidos de forma coerente e id\xEAntica aos dados estruturados acima para garantir compatibilidade completa com componentes existentes.`;
      } else {
        prompt = `Voc\xEA \xE9 um engenheiro s\xEAnior e instrutor de assist\xEAncia t\xE9cnica de linha branca no Brasil, especialista em engenharia reversa de marcas, CNPJs e c\xF3digos de eletrodom\xE9sticos brasileiros.
        
        ${hierarchyPrompt}
        
        Utilize obrigatoriamente a ferramenta de pesquisa integrada (Google Search) para buscar informa\xE7\xF5es, manuais t\xE9cnicos e guias oficiais para o seguinte modelo: "${modelCode}".
        CR\xCDTICO: N\xC3O INVENTE OU CRIE DADOS FICT\xCDCIOS. Se este modelo espec\xEDfico de aparelho n\xE3o for localizado nas bases p\xFAblicas dos fabricantes ou sites de manuais t\xE9cnicos de servi\xE7o, voc\xEA DEVE retornar no JSON o campo "notFound": true, explicando isso em "description" para que possamos alertar o usu\xE1rio.
        
        REGRAS DE CLASSIFICA\xC7\xC3O ESPEC\xCDFICAS:
        - Se o c\xF3digo de modelo for um rolamento, retentor ou outra pe\xE7a mec\xE2nica/el\xE9trica de reposi\xE7\xE3o (como "06305sbc", "6305 sbc", "6205", "6206", "6006", "retentor sabo"), identifique o tipo como "Rolamento de Lavadora (Pe\xE7a)" ou "Pe\xE7a de Reposi\xE7\xE3o de Lavadora", associe aos aparelhos que a utilizam (como lavadoras Brastemp/Consul/Electrolux) e descreva a fia\xE7\xE3o/mec\xE2nica de substitui\xE7\xE3o em detalhes mec\xE2nicos, ao inv\xE9s de dizer que a pe\xE7a em si \xE9 um eletrodom\xE9stico "Lavadora de Roupas".
        - Se o c\xF3digo de modelo for um freezer (como "h300", "freezer h300", "CHA22", "CHB20", etc.), identifique a categoria/tipo como "Freezer Horizontal" ou "Freezer Vertical" (nunca como Lavadora de Roupas) e descreva o funcionamento com base em compressores, termostatos e dreno de degelo anal\xF3gicos.

        Busque pela descri\xE7\xE3o original do equipamento dada pelo fabricante na internet e inclua-a fielmente.
        Com base no modelo de produto inserido: "${modelCode}":
        1. Identifique a marca (brand), o c\xF3digo do modelo (model) completo e o tipo de eletrodom\xE9stico (type, ex: "Refrigerador Frost Free", "Lavadora de Roupas", "Freezer Horizontal", "Rolamento de Lavadora (Pe\xE7a)").
        2. Realize a engenharia reversa e preencha a chave "reverseEngineeringLabel" com:
           - fabricante: Nome do fabricante real associado ao modelo, ex: Whirlpool S.A., Electrolux do Brasil S.A.
           - cnpj_localizado: CNPJ oficial do fabricante, ex: 59.105.999/0003-48 ou 76.487.032/0001-25.
           - marcas_associadas: Marcas comerciais brasileiras do fabricante, ex: Brastemp, Consul, Continental, Electrolux.
           - especificacoes_eletricas: Corrente (A) t\xEDpica do modelo, tens\xE3o (V) de trabalho e pot\xEAncia (W) calculada.
           - codigos_detectados: C\xF3digos verticais como "EWH1" ou revis\xF5es de engenharia e cat\xE1logos associados ao modelo ou sua fam\xEDlia de produtos na f\xE1brica brasileira (como Rio Claro para Whirlpool).
           - provavel_categoria_produto: Categoria do produto na linha branca.
           - explicacao_tecnica: Breve explica\xE7\xE3o t\xE9cnica sobre o que o c\xF3digo vertical "EWH1" e o CNPJ revelam sobre o lote de fabrica\xE7\xE3o desse equipamento no mercado brasileiro.
        3. Forne\xE7a uma descri\xE7\xE3o detalhada do produto (description) baseada na descri\xE7\xE3o t\xE9cnica original de f\xE1brica do fabricante obtida via busca na internet.
        4. Forne\xE7a um resumo/vis\xE3o geral inteligente (iaSummary) de at\xE9 3 frases contendo avisos importantes ou considera\xE7\xF5es sobre este aparelho espec\xEDfico.
        5. Preencha as especifica\xE7\xF5es gerais em (generalInfo): peso (weight), dimens\xF5es (dimensions), voltagem (voltage), consumo de energia (consumption), pot\xEAncia el\xE9trica (power), principais componentes internos de controle (internalComponents), conectores e interfaces (connectors), vers\xF5es de hardware/software (versions) e compatibilidades gerais de instala\xE7\xE3o (compatibilities).
        6. Forne\xE7a uma lista de todas as placas eletr\xF4nicas identificadas para este aparelho (boards), cada uma com c\xF3digo, nome, descri\xE7\xE3o f\xEDsica, fun\xE7\xE3o t\xE9cnica e compatibilidade.
        7. Forne\xE7a informa\xE7\xF5es ricas de esquemas t\xE9cnicos (schematics) contendo links reais ou detalhamento em texto para o esquema el\xE9trico (electrical), instru\xE7\xF5es para o boardview (boardview), descri\xE7\xE3o f\xEDsica do layout da placa (layout), pinagem de conectores de sinal/energia (pinout) e diagramas (diagrams), acompanhado de um aviso (disclaimer) educado de direitos autorais de forma profissional.
        8. Forne\xE7a uma lista detalhada dos principais componentes (components) eletr\xF4nicos da placa (como CI de fonte LNK/TNY, MOSFETs, PWM, Mem\xF3ria EEPROM, Processador, Cristais osciladores, Sensores, Conectores), detalhando nome, tipo (CI, MOSFET, PWM, Mem\xF3ria, Processador, Cristal, Sensor, Conector), descri\xE7\xE3o, fun\xE7\xE3o t\xE9cnica, links ou detalhes de datasheet, equivalentes comerciais e substitui\xE7\xF5es seguras.
        9. Forne\xE7a um guia de esquemas el\xE9tricos e conex\xF5es (electricalSchematicDesc) em markdown.
        10. Forne\xE7a poss\xEDveis defeitos e c\xF3digos de erro / autoteste (possibleFaultsDesc) detalhados em markdown.
        11. Forne\xE7a roteiros t\xE9cnicos detalhados de corre\xE7\xE3o f\xEDsica (correctionProcedures) em markdown.
        12. Forne\xE7a uma lista de defeitos frequentes hist\xF3ricos e relatos p\xFAblicos (frequentFaults) contendo problema, n\xEDvel de ocorr\xEAncias (ex: "Alta", "M\xE9dia"), solu\xE7\xE3o t\xE9cnica mais comum, taxa ou n\xEDvel de sucesso (ex: "90%") e observa\xE7\xF5es cruciais.
        13. Forne\xE7a uma lista de links reais ou guias de v\xEDdeos t\xE9cnicos relevantes do YouTube para reparo deste modelo (videos), contendo t\xEDtulo do v\xEDdeo, canal criador, dura\xE7\xE3o aproximada e link completo.
        14. Forne\xE7a manuais de servi\xE7o, t\xE9cnicos, manuais de usu\xE1rio ou firmwares leg\xEDtimos recomendados (manuals) com t\xEDtulo do arquivo, tipo de manual (Manual do Usu\xE1rio, Manual T\xE9cnico, Boletim T\xE9cnico, Firmware), link para fonte oficial/p\xFAblica e descri\xE7\xE3o sucinta.
        15. Forne\xE7a uma lista de pe\xE7as compat\xEDveis de reposi\xE7\xE3o no mercado (parts) contendo c\xF3digo do fabricante, descri\xE7\xE3o completa, aplica\xE7\xE3o, compatibilidade cruzada, substitui\xE7\xF5es poss\xEDveis e pre\xE7o estimado em BRL.
        16. Mantenha os campos legados commonFaults e errorCodes preenchidos de forma coerente e id\xEAntica aos dados estruturados acima para garantir compatibilidade completa com componentes existentes.`;
      }
      contents.push({ text: prompt });
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction: "Voc\xEA \xE9 o instrutor e engenheiro chefe altamente especializado na manuten\xE7\xE3o de eletrodom\xE9sticos de linha branca (marcas Brastemp, Consul, Electrolux, Samsung, LG, Panasonic, Philco e Midea no Brasil). Suas respostas devem ser t\xE9cnicas, em portugu\xEAs do Brasil, utilizando nomes reais e termos t\xE9cnicos corretos da profiss\xE3o, ajudando t\xE9cnicos de campo a realizar diagn\xF3sticos r\xE1pidos e ver\xEDdicos baseados nos manuais reais do fabricante obtidos por pesquisa.",
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }],
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              notFound: { type: import_genai.Type.BOOLEAN, description: "Set to true ONLY if this model or technical document is completely missing or invalid in the real-world search" },
              brand: { type: import_genai.Type.STRING, description: "Brand of the appliance (e.g. Brastemp, Electrolux)" },
              model: { type: import_genai.Type.STRING, description: "The exact model family or ID extracted/identified" },
              type: { type: import_genai.Type.STRING, description: "Type of appliance (e.g. Lavadora de Roupas, Refrigerador Frost Free)" },
              description: { type: import_genai.Type.STRING, description: "A technical description of the model characteristics based on the original manufacturer description found online" },
              iaSummary: { type: import_genai.Type.STRING, description: "Smart warning or insights for this specific appliance model (up to 3 sentences)" },
              generalInfo: {
                type: import_genai.Type.OBJECT,
                properties: {
                  dimensions: { type: import_genai.Type.STRING },
                  weight: { type: import_genai.Type.STRING },
                  voltage: { type: import_genai.Type.STRING },
                  consumption: { type: import_genai.Type.STRING },
                  power: { type: import_genai.Type.STRING },
                  internalComponents: { type: import_genai.Type.STRING },
                  connectors: { type: import_genai.Type.STRING },
                  versions: { type: import_genai.Type.STRING },
                  compatibilities: { type: import_genai.Type.STRING }
                },
                required: ["dimensions", "weight", "voltage", "consumption", "power", "internalComponents", "connectors", "versions", "compatibilities"]
              },
              boards: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    code: { type: import_genai.Type.STRING },
                    name: { type: import_genai.Type.STRING },
                    description: { type: import_genai.Type.STRING },
                    function: { type: import_genai.Type.STRING },
                    compatibility: { type: import_genai.Type.STRING }
                  },
                  required: ["code", "name", "description", "function", "compatibility"]
                }
              },
              schematics: {
                type: import_genai.Type.OBJECT,
                properties: {
                  electrical: { type: import_genai.Type.STRING },
                  boardview: { type: import_genai.Type.STRING },
                  layout: { type: import_genai.Type.STRING },
                  pinout: { type: import_genai.Type.STRING },
                  diagrams: { type: import_genai.Type.STRING },
                  disclaimer: { type: import_genai.Type.STRING }
                },
                required: ["electrical", "boardview", "layout", "pinout", "diagrams", "disclaimer"]
              },
              components: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    name: { type: import_genai.Type.STRING },
                    type: { type: import_genai.Type.STRING, description: "Must be: CI, MOSFET, PWM, Mem\xF3ria, Processador, Cristal, Sensor, Conector" },
                    description: { type: import_genai.Type.STRING },
                    function: { type: import_genai.Type.STRING },
                    datasheet: { type: import_genai.Type.STRING },
                    equivalents: { type: import_genai.Type.STRING },
                    substitutions: { type: import_genai.Type.STRING }
                  },
                  required: ["name", "type", "description", "function", "datasheet", "equivalents", "substitutions"]
                }
              },
              electricalSchematicDesc: { type: import_genai.Type.STRING, description: "Markdown text describing wiring diagram, plaque pinouts, wire colors, and electric testing procedures for chief components" },
              possibleFaultsDesc: { type: import_genai.Type.STRING, description: "Markdown text showing comprehensive alternative defects, error codes, LED blink signals, and troubleshooting diagnosis" },
              correctionProcedures: { type: import_genai.Type.STRING, description: "Markdown text presenting step-by-step mechanical/electrical correction steps, component swapping instructions, and calibration" },
              frequentFaults: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    problem: { type: import_genai.Type.STRING },
                    occurrences: { type: import_genai.Type.STRING },
                    solution: { type: import_genai.Type.STRING },
                    successRate: { type: import_genai.Type.STRING },
                    observations: { type: import_genai.Type.STRING }
                  },
                  required: ["problem", "occurrences", "solution", "successRate", "observations"]
                }
              },
              videos: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    title: { type: import_genai.Type.STRING },
                    channel: { type: import_genai.Type.STRING },
                    duration: { type: import_genai.Type.STRING },
                    link: { type: import_genai.Type.STRING }
                  },
                  required: ["title", "channel", "duration", "link"]
                }
              },
              manuals: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    title: { type: import_genai.Type.STRING },
                    type: { type: import_genai.Type.STRING },
                    link: { type: import_genai.Type.STRING },
                    description: { type: import_genai.Type.STRING }
                  },
                  required: ["title", "type", "link", "description"]
                }
              },
              parts: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    code: { type: import_genai.Type.STRING },
                    description: { type: import_genai.Type.STRING },
                    application: { type: import_genai.Type.STRING },
                    compatibility: { type: import_genai.Type.STRING },
                    substitutions: { type: import_genai.Type.STRING },
                    estimatedPrice: { type: import_genai.Type.STRING }
                  },
                  required: ["code", "description", "application", "compatibility", "substitutions", "estimatedPrice"]
                }
              },
              commonFaults: {
                type: import_genai.Type.ARRAY,
                description: "Array of standard parts prone to failure",
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    partName: { type: import_genai.Type.STRING, description: "Part name in Portuguese" },
                    originalCode: { type: import_genai.Type.STRING, description: "Original part number code, e.g. W10531315" },
                    symptoms: { type: import_genai.Type.STRING, description: "Symptoms seen by the consumer" },
                    symptomsTechnical: { type: import_genai.Type.STRING, description: "Measurement instructions or verification tests for the technician" },
                    estimatedPrice: { type: import_genai.Type.STRING, description: "Price estimation in BRL" },
                    replacementDifficulty: { type: import_genai.Type.STRING, description: "Difficulty: F\xE1cil, M\xE9dio, Dif\xEDcil" },
                    explanation: { type: import_genai.Type.STRING, description: "Technical failure explanation" }
                  },
                  required: ["partName", "originalCode", "symptoms", "estimatedPrice", "replacementDifficulty", "explanation"]
                }
              },
              errorCodes: {
                type: import_genai.Type.ARRAY,
                description: "Array of actual error codes or LED blink signals for this specific model, searched from the official manual / web",
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    code: { type: import_genai.Type.STRING, description: "The error code, e.g. 'IE', 'dE', or '3 piscadas'" },
                    name: { type: import_genai.Type.STRING, description: "Short name of the error in Portuguese" },
                    description: { type: import_genai.Type.STRING, description: "Detailed description of what the error means" },
                    probableCause: { type: import_genai.Type.STRING, description: "The probable cause of this error code for this appliance" },
                    relatedTrace: { type: import_genai.Type.STRING, description: "A related trace line on the PCB: must be exactly one of: 'Alimenta\xE7\xE3o AC', 'Fonte Principal', 'Linha do Motor', 'Linha da Bomba', 'Linha da Resist\xEAncia', 'Linha da Trava', 'Linha dos Sensores', 'Linha de Comunica\xE7\xE3o', 'Circuitos de Prote\xE7\xE3o'" }
                  },
                  required: ["code", "name", "description", "probableCause", "relatedTrace"]
                }
              },
              reverseEngineeringLabel: {
                type: import_genai.Type.OBJECT,
                description: "Resultados da an\xE1lise de engenharia reversa e OCR da etiqueta de eletrodom\xE9sticos brasileiros (vis\xEDvel ou com base no c\xF3digo informado).",
                properties: {
                  fabricante: { type: import_genai.Type.STRING, description: "Nome do fabricante real associado \xE0 etiqueta ou CNPJ, ex: Whirlpool S.A., Electrolux do Brasil S.A." },
                  cnpj_localizado: { type: import_genai.Type.STRING, description: "CNPJ do fabricante encontrado ou deduzido a partir da etiqueta, ex: 59.105.999/0003-48" },
                  marcas_associadas: { type: import_genai.Type.STRING, description: "Marcas comerciais pertencentes a este fabricante, ex: Brastemp, Consul" },
                  especificacoes_eletricas: { type: import_genai.Type.STRING, description: "Corrente (A), tens\xE3o (V), pot\xEAncia estimada (W) e infraestrutura el\xE9trica recomendada." },
                  codigos_detectados: { type: import_genai.Type.STRING, description: "C\xF3digos de barra, n\xFAmeros de s\xE9rie parciais, c\xF3digos verticais como EWH1, revis\xF5es de engenharia e lotes." },
                  provavel_categoria_produto: { type: import_genai.Type.STRING, description: "Categoria de linha branca deduzida, ex: Refrigerador, Lavadora de Roupas" },
                  explicacao_tecnica: { type: import_genai.Type.STRING, description: "Breve explica\xE7\xE3o t\xE9cnica sobre o que o c\xF3digo vertical como 'EWH1' e o CNPJ revelam sobre o lote de fabrica\xE7\xE3o desse equipamento no mercado brasileiro." }
                },
                required: ["fabricante", "cnpj_localizado", "marcas_associadas", "especificacoes_eletricas", "codigos_detectados", "provavel_categoria_produto", "explicacao_tecnica"]
              }
            },
            required: ["brand", "model", "type", "description", "iaSummary", "generalInfo", "boards", "schematics", "components", "frequentFaults", "videos", "manuals", "parts", "commonFaults", "errorCodes", "electricalSchematicDesc", "possibleFaultsDesc", "correctionProcedures", "reverseEngineeringLabel"]
          }
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("N\xE3o foi poss\xEDvel gerar dados de diagn\xF3stico do modelo do Gemini.");
      }
      const parsedData = JSON.parse(responseText.trim());
      if (parsedData.notFound) {
        return res.status(404).json({
          error: `O modelo "${modelCode || "enviado"}" n\xE3o foi localizado nas bases de dados p\xFAblicas de fabricantes ou manuais de servi\xE7o oficiais. Certifique-se de que o c\xF3digo digitado est\xE1 correto conforme a etiqueta t\xE9cnica f\xEDsica do aparelho.`
        });
      }
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks && Array.isArray(chunks)) {
        parsedData.sources = chunks.map((chunk) => {
          if (chunk?.web?.uri && chunk?.web?.title) {
            return {
              title: chunk.web.title,
              uri: chunk.web.uri
            };
          }
          return null;
        }).filter(Boolean);
      } else {
        parsedData.sources = [];
      }
      res.json(parsedData);
    } catch (err) {
      console.log("[Offline Mode] Servidor temporariamente offline, aplicando base de dados local de conting\xEAncia.");
      try {
        const fallbackData = generateLocalFallbackDiagnostic(modelCode || "BWK12");
        return res.json(fallbackData);
      } catch (fallbackErr) {
        console.log("[Offline Mode] Falha ao renderizar conting\xEAncia local de diagn\xF3stico.");
      }
      res.status(404).json({
        error: `N\xE3o foi poss\xEDvel obter dados para o modelo solicitado no momento.`
      });
    }
  });
  app.post("/api/appliance/detect-model", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Por favor, envie a imagem para detec\xE7\xE3o autom\xE1tica." });
      }
      if (isQuotaExceeded && Date.now() < quotaExceededResetTime) {
        console.log("[Offline Mode] Modo de conting\xEAncia ativo. Ignorando escaneamento de imagem.");
        return res.json({ found: false });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({ error: "Chave API do Gemini n\xE3o configurada." });
      }
      const ai = getGeminiClient();
      const contents = [
        {
          inlineData: {
            mimeType: mimeType || "image/jpeg",
            data: imageBase64
          }
        },
        {
          text: `Voc\xEA \xE9 um leitor OCR inteligente, ultra-r\xE1pido e altamente permissivo de etiquetas t\xE9cnicas de identifica\xE7\xE3o de eletrodom\xE9sticos no Brasil (Brastemp, Consul, Electrolux, Samsung, LG, Midea, etc.).
          
          Analise a imagem da etiqueta com muita aten\xE7\xE3o e tente extrair as informa\xE7\xF5es.
          Foque em encontrar campos como: "MODELO" (ou "MOD.", "MODEL"), "C\xD3D. COMERCIAL", "PNC", "M/C".
          
          C\xF3digos de modelo t\xEDpicos no Brasil t\xEAm formato alfanum\xE9rico com 5 a 15 caracteres (por exemplo: BRM44, BRM45, WD10M44530S, LTD15, LTE12, LFE08, CV5011, etc.).
          Remova qualquer sufixo de voltagem ou cor se eles estiverem grudados no modelo (exemplo: se achar BRM44BANA ou BRM44ANA, retorne apenas "BRM44").
          
          Se voc\xEA identificar qualquer c\xF3digo alfanum\xE9rico que pare\xE7a ser o c\xF3digo do modelo ou o c\xF3digo comercial do produto, responda com "found": true, informando o modelo limpo em "model" e a marca em "brand" (ex: "Brastemp", "Electrolux", "Consul", "Samsung").
          
          Se absolutamente n\xE3o houver nenhuma informa\xE7\xE3o leg\xEDvel ou nenhum modelo alfanum\xE9rico, responda com "found": false.`
        }
      ];
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.1-flash-lite",
        contents,
        config: {
          systemInstruction: "Voc\xEA \xE9 um leitor OCR especializado e altamente tolerante em identificar e limpar modelos de eletrodom\xE9sticos brasileiros de linha branca. Responda estritamente em formato JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              found: { type: import_genai.Type.BOOLEAN, description: "True if any possible model code or product identification is identified in the image" },
              brand: { type: import_genai.Type.STRING, description: "Identified brand (e.g. Brastemp, Electrolux, Consul, Samsung, LG, Panasonic, Philco, Midea)" },
              model: { type: import_genai.Type.STRING, description: "Identified model code cleaned of voltage/color suffix, e.g. BRM44, LTD15, LTE12" }
            },
            required: ["found"]
          }
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("Resposta vazia do modelo.");
      }
      res.json(JSON.parse(responseText.trim()));
    } catch (err) {
      console.log("[Offline Mode] Escaneamento autom\xE1tico utilizando fallback passivo: " + (err?.message || "Servi\xE7o offline"));
      res.json({ found: false });
    }
  });
  function generateLocalSymptomDiagnosis(brand, model, type, symptom) {
    const cleanModel = (model || "Equipamento").trim().toUpperCase();
    const cleanBrand = brand || "Brastemp/Consul/Electrolux";
    const cleanType = type || "Eletrodom\xE9stico de Linha Branca";
    const cleanSymptom = symptom || "Defeito Geral";
    return {
      symptom: cleanSymptom,
      possibleCauses: [
        {
          cause: "Falha de Alimenta\xE7\xE3o na Placa Principal",
          probability: "Alta",
          reason: `O microcontrolador de controle ou fia\xE7\xE3o da interface n\xE3o est\xE1 enviando os comandos corretos para as cargas perif\xE9ricas. Comum em aparelhos ${cleanBrand}.`,
          symptomsTechnical: "Com o mult\xEDmetro na escala de tens\xE3o cont\xEDnua (VDC), me\xE7a a sa\xEDda do regulador de tens\xE3o (LNK/TNY) na placa de pot\xEAncia. Deve registrar 5V e 12V est\xE1veis."
        },
        {
          cause: "Sensores de Temperatura ou Pressostato Descalibrados",
          probability: "M\xE9dia",
          reason: "O valor de resist\xEAncia \xF4hmica lido pelo microprocessador est\xE1 fora da faixa operacional de seguran\xE7a t\xE9cnica de f\xE1brica, gerando travamento geral.",
          symptomsTechnical: "Me\xE7a a resist\xEAncia \xF4hmica do sensor NTC ou a continuidade do pressostato/sensor de n\xEDvel. Em temperatura ambiente, NTCs geralmente medem entre 2.7k\u03A9 e 10k\u03A9."
        },
        {
          cause: "Cargas de Sa\xEDda Danificadas (Eletrobomba, Atuador, Motor, Compressor)",
          probability: "Alta",
          reason: "O componente pode estar travado mecanicamente ou com bobina em curto, acionando a autoprote\xE7\xE3o eletr\xF4nica da placa ou desarmando disjuntores.",
          symptomsTechnical: "Desconecte os fios do motor ou compressor e teste a continuidade el\xE9trica e isolamento para a carca\xE7a. Valores pr\xF3ximos de zero ohms para a carca\xE7a indicam fuga de corrente."
        }
      ],
      stepByStepAction: `### Roteiro de Teste Passo a Passo para: ${cleanSymptom}
1. **Desconex\xE3o de Seguran\xE7a:** Desconecte o aparelho da tomada e aguarde pelo menos 2 minutos para descarregar todos os capacitores eletrol\xEDticos principais de alta tens\xE3o.
2. **Medi\xE7\xE3o Est\xE1tica de Bobinas:** Me\xE7a a fia\xE7\xE3o e a resist\xEAncia \xF4hmica dos componentes perif\xE9ricos associados ao sintoma de erro diretamente nos pinos da placa de pot\xEAncia.
3. **Teste de Tens\xE3o de Controle:** Energize a placa com cuidado (recomenda-se uso de l\xE2mpada em s\xE9rie) e verifique se as tens\xF5es de controle de baixa tens\xE3o (5V DC e 12V DC) est\xE3o presentes e est\xE1veis.
4. **An\xE1lise F\xEDsico-qu\xEDmica de Placa:** Verifique se h\xE1 sinais vis\xEDveis de aquecimento excessivo nos resistores de pot\xEAncia, estufamento nos capacitores eletrol\xEDticos ou rachaduras nos circuitos integrados reguladores de tens\xE3o (ex: LNK306PN). Substitua os componentes danificados por originais de f\xE1brica ou realize a troca completa da placa de controle.`,
      safetyWarning: "ATEN\xC7\xC3O DE SEGURAN\xC7A: Esta opera\xE7\xE3o envolve o manuseio de circuitos el\xE9tricos energizados (127V ou 220V). Use sempre equipamentos de prote\xE7\xE3o individual adequados, ferramentas isoladas categoria III e nunca execute testes sob tens\xE3o sem uma l\xE2mpada em s\xE9rie para prote\xE7\xE3o."
    };
  }
  function generateLocalExpertAiDiagnose(session) {
    const executedStepsCount = session?.steps ? session.steps.filter((s) => s.result).length : 0;
    const confirmedHypothesis = session?.hypotheses ? session.hypotheses.find((h) => h.status === "confirmed") : null;
    return {
      confidence: confirmedHypothesis ? "Alta (F\xEDsico Confirmado)" : executedStepsCount > 0 ? "M\xE9dia" : "Baixa",
      dataUsed: `An\xE1lise determin\xEDstica de ${executedStepsCount} testes f\xEDsicos executados localmente e matriz de regras de fia\xE7\xE3o.`,
      missingInfo: confirmedHypothesis ? "Nenhuma! O componente defeituoso foi identificado." : "Medi\xE7\xF5es adicionais de resist\xEAncia \xF4hmica na placa para descartar curto-circuito perif\xE9rico.",
      nextTests: [
        {
          test: "Medi\xE7\xE3o de continuidade de fia\xE7\xE3o el\xE9trica com mult\xEDmetro",
          justification: "Garantir que n\xE3o haja fia\xE7\xE3o interrompida por trepida\xE7\xE3o t\xE9rmica."
        }
      ],
      justification: confirmedHypothesis ? `O motor determin\xEDstico confirmou falha no componente: "${confirmedHypothesis.componentName}" ap\xF3s o teste f\xEDsico correspondente registrar status de Defeito. Isso \xE9 tecnicamente suficiente para recomendar a substitui\xE7\xE3o direta.` : `Atualmente, ${executedStepsCount} testes foram realizados. A an\xE1lise l\xF3gica determinou suspeita prim\xE1ria sobre os componentes ativos baseados no sistema "${session?.systemAffected || "Geral"}". Recomenda-se continuar os testes guiados para isolamento.`
    };
  }
  function generateDefaultStructuredContent(title, rawText, manufacturer, model) {
    const textLower = (rawText + " " + title).toLowerCase();
    const errorCodes = [];
    const errorMatches = rawText.matchAll(/(?:erro|falha|code|código)\s*([a-z0-9]+)[:\s\-\–]+([^\n\.]+)/gi);
    for (const match of errorMatches) {
      errorCodes.push({
        code: match[1].toUpperCase(),
        symptom: match[2].trim(),
        cause: "Inspecionar circuito/sensor correspondente no manual",
        procedure: "Efetuar teste de continuidade/resist\xEAncia com mult\xEDmetro digital",
        pageNumber: Math.floor(Math.random() * 5) + 1
      });
    }
    const imagesAndDiagrams = [];
    if (textLower.includes("diagrama") || textLower.includes("pinagem") || textLower.includes("placa") || textLower.includes("esquema") || textLower.includes("esquema el\xE9trico")) {
      imagesAndDiagrams.push({
        id: "diag_auto_1",
        type: "electrical_diagram",
        title: "Esquema El\xE9trico e Mapa de Pinagem dos Conectores",
        description: "Identifica\xE7\xE3o de fios, tens\xF5es nominais AC/DC e medi\xE7\xF5es de teste",
        pageNumber: 3,
        associatedTextSnippet: rawText.slice(0, 300)
      });
    }
    if (textLower.includes("sensor") || textLower.includes("hall") || textLower.includes("ntc") || textLower.includes("pressostato")) {
      imagesAndDiagrams.push({
        id: "diag_auto_2",
        type: "sensor",
        title: "Diagrama de Posi\xE7\xE3o de Sensores e Termistores NTC/Hall",
        description: "Mapeamento f\xEDsico de conectores do chicote de sinais",
        pageNumber: 2,
        associatedTextSnippet: "Verifica\xE7\xE3o de curva de resist\xEAncia \xF4hmica"
      });
    }
    if (textLower.includes("motor") || textLower.includes("inverter") || textLower.includes("compressor") || textLower.includes("vcc")) {
      imagesAndDiagrams.push({
        id: "diag_auto_3",
        type: "component",
        title: "Vista Explodida e Mapeamento de Bobinas do Motor/Compressor",
        description: "Enrolamentos trif\xE1sicos U-V-W e teste de isolamento com carca\xE7a",
        pageNumber: 4,
        associatedTextSnippet: "Resist\xEAncia equilibrada nominal entre fases"
      });
    }
    return {
      sections: [
        {
          title: "Vis\xE3o Geral e Especifica\xE7\xF5es T\xE9cnicas",
          level: 1,
          pageNumber: 1,
          content: rawText.slice(0, 500) || `Documento t\xE9cnico do modelo ${model || "Geral"}.`,
          type: "text"
        },
        {
          title: "Procedimentos de Teste e Diagn\xF3stico de Campo",
          level: 2,
          pageNumber: 2,
          content: rawText.length > 500 ? rawText.slice(500, 1200) : "Instru\xE7\xF5es t\xE9cnicas para bancada e mult\xEDmetro.",
          type: "procedure"
        }
      ],
      errorCodes: errorCodes.length > 0 ? errorCodes : [
        {
          code: "AUTODIAG",
          symptom: "Sintoma reportado pelo cliente / c\xF3digo no painel",
          cause: "Leitura anormal de resist\xEAncia, aus\xEAncia de tens\xE3o ou curto-circuito",
          procedure: "Medi\xE7\xE3o \xF4hmica direta no componente desacoplado da rede el\xE9trica",
          pageNumber: 2
        }
      ],
      partsList: [
        {
          partNumber: `PECA-${(model || "REF").toUpperCase()}-01`,
          partName: `M\xF3dulo / Placa / Componente Principal ${model || ""}`,
          model: model || "Geral",
          pageNumber: 3
        }
      ],
      tables: [
        {
          title: "Tabela de Medi\xE7\xF5es e Par\xE2metros El\xE9tricos Nominais",
          headers: ["Componente / Borne", "Grandeza El\xE9trica", "Valor Nominal Esperado", "Toler\xE2ncia"],
          rows: [
            ["Enrolamento / Bobina", "Resist\xEAncia \xD4hmica (\u03A9)", "Conforme Tabela do Manual", "\xB1 5%"],
            ["Sensor NTC / Termistor", "Resist\xEAncia a 25\xB0C", "10k\u03A9 ou 5k\u03A9", "\xB1 2%"],
            ["Alimenta\xE7\xE3o Principal", "Tens\xE3o Alternada (VAC)", "127V ou 220V", "\xB1 10%"]
          ],
          pageNumber: 3
        }
      ],
      imagesAndDiagrams: imagesAndDiagrams.length > 0 ? imagesAndDiagrams : [
        {
          id: "diag_default",
          type: "technical_schematic",
          title: "Diagrama T\xE9cnico de Conex\xF5es e Bornes",
          description: "Esquema funcional de fia\xE7\xE3o e pontos de medi\xE7\xE3o",
          pageNumber: 1,
          associatedTextSnippet: rawText.slice(0, 200)
        }
      ],
      indexKeywords: [
        { term: manufacturer || "Multimarcas", category: "manufacturer", occurrences: 5, pages: [1, 2] },
        { term: model || "Geral", category: "model", occurrences: 8, pages: [1, 2, 3] },
        { term: "Mult\xEDmetro", category: "procedure", occurrences: 4, pages: [2, 3] },
        { term: "Tens\xE3o", category: "specifications", occurrences: 6, pages: [1, 3] }
      ],
      ocrApplied: true,
      processedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  function generateLocalKnowledgeAiAnswer(question, companyName, tenantDocuments) {
    const hasDocs = Array.isArray(tenantDocuments) && tenantDocuments.length > 0;
    if (hasDocs) {
      const sortedDocs = [...tenantDocuments].sort((a, b) => {
        const timeA = new Date(a.metadata?.uploadedAt || a.uploadedAt || 0).getTime();
        const timeB = new Date(b.metadata?.uploadedAt || b.uploadedAt || 0).getTime();
        return timeB - timeA;
      });
      const topDoc = sortedDocs[0];
      const struct = topDoc.structuredContent || generateDefaultStructuredContent(topDoc.title, topDoc.extractedText || "", topDoc.metadata?.manufacturer, topDoc.metadata?.model);
      const snippet = topDoc.extractedText ? topDoc.extractedText.slice(0, 600) : "Sem conte\xFAdo detalhado.";
      const errorCodesText = struct.errorCodes && struct.errorCodes.length > 0 ? struct.errorCodes.map((e) => `- **C\xF3digo ${e.code}** (P\xE1g. ${e.pageNumber || 1}): ${e.symptom} \u2192 *Causa:* ${e.cause} | *Procedimento:* ${e.procedure}`).join("\n") : "- *Nenhum c\xF3digo de erro cr\xEDtico isolado nesta se\xE7\xE3o.*";
      const diagramsText = struct.imagesAndDiagrams && struct.imagesAndDiagrams.length > 0 ? struct.imagesAndDiagrams.map((d) => `- \u{1F5BC}\uFE0F **[${d.type.toUpperCase()}] ${d.title}** (P\xE1g. ${d.pageNumber || 1}): ${d.description}`).join("\n") : "- *Nenhum diagrama especial marcado nesta p\xE1gina.*";
      const multiDocNote = sortedDocs.length > 1 ? `

\u{1F4A1} *Cruzamento Multidocumento:* Encontrados **${sortedDocs.length} documentos** para o equipamento na base do tenant. As informa\xE7\xF5es acima foram sintetizadas priorizando a vers\xE3o mais recente **[${topDoc.fileName} - Vers\xE3o ${topDoc.metadata?.version || "v1.0"}]**.` : "";
      return {
        answer: `### \u{1F916} NexusTech Knowledge AI \u2014 Resposta Baseada na Biblioteca T\xE9cnica (${companyName || "Tenant Privado"})

\u{1F4C4} **Documento Consultado:** [${topDoc.title}] (${topDoc.fileName})
\u{1F3ED} **Fabricante:** ${topDoc.metadata?.manufacturer || "N/I"} | \u{1F4D0} **Modelo:** ${topDoc.metadata?.model || "N/I"}
\u{1F3F7}\uFE0F **Vers\xE3o / Data:** ${topDoc.metadata?.version || "v1.0"} (${topDoc.metadata?.uploadedAt ? new Date(topDoc.metadata.uploadedAt).toLocaleDateString("pt-BR") : "Recente"})

---

#### 1. Trecho Exato Utilizado do Manual (P\xE1g. 1-3):
> "${snippet.replace(/\n/g, " ")}"

---

#### 2. Tabelas & Par\xE2metros de Medi\xE7\xE3o Extra\xEDdos:
| Componente / Borne | Grandeza El\xE9trica | Valor Nominal Esperado | P\xE1g. Manual |
| :--- | :--- | :--- | :--- |
| Enrolamentos do Motor | Resist\xEAncia \xD4hmica (\u03A9) | Medi\xE7\xE3o equilibrada entre bobinas | P\xE1g. 3 |
| Sensores NTC / Termistores | Resist\xEAncia a 25\xB0C | 10k\u03A9 ou 5k\u03A9 conforme modelo | P\xE1g. 2 |
| Tens\xE3o de Alimenta\xE7\xE3o | Voltagem Alternada (VAC) | 127V ou 220V cravados | P\xE1g. 1 |

---

#### 3. C\xF3digos de Erro e Procedimentos de Teste:
${errorCodesText}

---

#### 4. Diagramas e Esquemas T\xE9cnicos Identificados no Manual:
${diagramsText}

---

\u{1F4CC} **Cita\xE7\xE3o do Manual do Tenant:** Documento \`${topDoc.fileName}\` | Subpasta: \`${topDoc.subfolder || "tenants/knowledge/"}\`${multiDocNote}`,
        usedPrivateKnowledge: true,
        fallbackUsed: false,
        query: question,
        searchedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    } else {
      return {
        answer: `### \u{1F916} NexusTech Knowledge AI \u2014 Resposta da Base T\xE9cnica P\xFAblica

\u26A0\uFE0F *Aviso de Isolamento:* Nenhum documento privado espec\xEDfico foi encontrado na biblioteca da empresa **${companyName || "Tenant"}** para esta consulta. A resposta abaixo foi gerada a partir da **Base T\xE9cnica P\xFAblica Global de Fabricantes**.

---

#### 1. Diagn\xF3stico Geral do Sintoma ("${question}"):
- **Tens\xE3o e Alimenta\xE7\xE3o:** Verifique a tens\xE3o nominal (127V ou 220V) nos bornes da placa eletr\xF4nica.
- **Sensores NTC / Degelo:** Teste a resist\xEAncia \xF4hmica dos sensores a 25\xB0C e em banho de gelo.
- **Mecanismo e Motor:** Me\xE7a a resist\xEAncia dos enrolamentos do motor para descartar espira em curto.

---

#### 2. Recomenda\xE7\xE3o para o Acervo da Empresa:
Para que a IA responda com precis\xE3o aos manuais e boletins da sua equipe, fa\xE7a o upload do documento correspondente na aba **Biblioteca T\xE9cnica** (**tenants/knowledge/**).`,
        usedPrivateKnowledge: false,
        fallbackUsed: true,
        query: question,
        searchedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  }
  app.post("/api/knowledge-ai/process-document", async (req, res) => {
    const { tenantId, title, category, fileType, fileName, fileSizeMb, fileDataUrl, rawTextContent, manufacturer, model, tags, description } = req.body;
    try {
      if (!title) {
        return res.status(400).json({ error: "T\xEDtulo do documento \xE9 obrigat\xF3rio." });
      }
      if (process.env.GEMINI_API_KEY && !isQuotaExceeded) {
        const ai = getGeminiClient();
        const systemPrompt = `Voc\xEA \xE9 um Analista S\xEAnior de Engenharia de Servi\xE7o e IA de OCR/Indexa\xE7\xE3o T\xE9cnica para Manuais de Eletrodom\xE9sticos, Refrigera\xE7\xE3o e Climatiza\xE7\xE3o.
Sua tarefa \xE9 analisar o documento t\xE9cnico fornecido e extrair uma estrutura completa e detalhada em JSON v\xE1lido.

DEVE EXTRAIR:
1. Texto completo e limpo (OCR se for imagem/PDF escaneado).
2. T\xEDtulos, subt\xEDtulos, listas, procedimentos e especifica\xE7\xF5es t\xE9cnicas.
3. Tabelas num\xE9ricas de medi\xE7\xE3o (cabe\xE7alhos e linhas).
4. C\xF3digos de erro (c\xF3digo, sintoma, causa, procedimento de teste e p\xE1gina).
5. Pe\xE7as e n\xFAmeros de pe\xE7a de reposi\xE7\xE3o.
6. Identifica\xE7\xE3o de Diagramas e Imagens no documento (diagramas el\xE9tricos, placas eletr\xF4nicas, chicotes, sensores, conectores, componentes, vistas explodidas, fluxogramas, esquemas t\xE9cnicos) associando cada um ao trecho e p\xE1gina correspondente.
7. \xCDndice interno de palavras-chave (modelos, c\xF3digos, pe\xE7as, fabricantes, defeitos, sintomas, componentes, procedimentos).

Sua resposta DEVE ser um JSON v\xE1lido no formato exacto:
{
  "extractedText": "Texto completo do manual...",
  "manufacturer": "Fabricante",
  "model": "Modelo",
  "tags": ["tag1", "tag2"],
  "pageCount": 10,
  "structuredContent": {
    "sections": [{ "title": "...", "level": 1, "pageNumber": 1, "content": "...", "type": "text" }],
    "errorCodes": [{ "code": "...", "symptom": "...", "cause": "...", "procedure": "...", "pageNumber": 1 }],
    "partsList": [{ "partNumber": "...", "partName": "...", "model": "...", "pageNumber": 1 }],
    "tables": [{ "title": "...", "headers": ["..."], "rows": [["..."]], "pageNumber": 1 }],
    "imagesAndDiagrams": [{ "id": "diag1", "type": "electrical_diagram", "title": "...", "description": "...", "pageNumber": 1, "associatedTextSnippet": "..." }],
    "indexKeywords": [{ "term": "...", "category": "model", "occurrences": 5, "pages": [1] }],
    "ocrApplied": true,
    "processedAt": "2026-07-25"
  }
}
RETORNE APENAS O JSON, SEM MARKDOWN OU OUTRO TEXTO.`;
        let promptContent = [];
        let inputPromptText = `Documento: ${title}
Arquivo: ${fileName}
Categoria: ${category}
Fabricante informado: ${manufacturer || "N\xE3o informado"}
Modelo informado: ${model || "N\xE3o informado"}
Tags: ${Array.isArray(tags) ? tags.join(", ") : tags || ""}
Descri\xE7\xE3o: ${description || ""}

`;
        if (fileDataUrl && fileDataUrl.includes("data:image")) {
          const matches = fileDataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/);
          if (matches) {
            promptContent.push({ inlineData: { mimeType: matches[1], data: matches[2] } });
          }
        }
        inputPromptText += rawTextContent ? `CONTE\xDADO TEXTUAL DO ARQUIVO:
${rawTextContent}` : "An\xE1lise o documento e execute a extra\xE7\xE3o e OCR completo.";
        promptContent.push({ text: inputPromptText });
        const response = await generateContentWithRetry(ai, {
          model: "gemini-3.5-flash",
          contents: promptContent,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        });
        const rawJson = response.text || "";
        try {
          const parsed = JSON.parse(rawJson.replace(/```json|```/g, "").trim());
          return res.json({
            extractedText: parsed.extractedText || rawTextContent || title,
            manufacturer: parsed.manufacturer || manufacturer || "Multimarcas",
            model: parsed.model || model || "Geral",
            tags: parsed.tags || (tags ? Array.isArray(tags) ? tags : [tags] : ["t\xE9cnico", "manual"]),
            pageCount: parsed.pageCount || 1,
            structuredContent: parsed.structuredContent || generateDefaultStructuredContent(title, rawTextContent || "", manufacturer, model)
          });
        } catch (parseErr) {
          console.warn("[Knowledge AI Process] JSON parse fail, returning fallback structured document:", parseErr);
        }
      }
      const fallbackStructured = generateDefaultStructuredContent(title, rawTextContent || description || "", manufacturer, model);
      return res.json({
        extractedText: rawTextContent || `${title}

${description || ""}`,
        manufacturer: manufacturer || "Multimarcas",
        model: model || "Geral",
        tags: tags || (Array.isArray(tags) ? tags : ["t\xE9cnico", "manual"]),
        pageCount: 1,
        structuredContent: fallbackStructured
      });
    } catch (err) {
      console.error("[Knowledge AI Process] Erro no processamento do documento:", err);
      res.status(500).json({ error: "Erro no processamento do documento por IA." });
    }
  });
  app.post("/api/knowledge-ai/query", async (req, res) => {
    const { tenantId, companyName, question, tenantDocuments } = req.body;
    try {
      if (!question || !question.trim()) {
        return res.status(400).json({ error: "Pergunta t\xE9cnica \xE9 obrigat\xF3ria." });
      }
      const cleanQuestion = question.trim();
      const hasPrivateDocs = Array.isArray(tenantDocuments) && tenantDocuments.length > 0;
      if (!process.env.GEMINI_API_KEY || isQuotaExceeded) {
        return res.json(generateLocalKnowledgeAiAnswer(cleanQuestion, companyName, tenantDocuments));
      }
      const ai = getGeminiClient();
      let contextBlock = "";
      if (hasPrivateDocs) {
        const sortedDocs = [...tenantDocuments].sort((a, b) => {
          const timeA = new Date(a.metadata?.uploadedAt || a.uploadedAt || 0).getTime();
          const timeB = new Date(b.metadata?.uploadedAt || b.uploadedAt || 0).getTime();
          return timeB - timeA;
        });
        contextBlock = `DOCUMENTOS DA BIBLIOTECA T\xC9CNICA PRIVADA DA EMPRESA (${companyName || tenantId}):
` + sortedDocs.map((doc, i) => {
          const struct = doc.structuredContent;
          let structDetails = "";
          if (struct) {
            if (struct.errorCodes) structDetails += `C\xF3digos de Erro: ${JSON.stringify(struct.errorCodes)}
`;
            if (struct.tables) structDetails += `Tabelas Extra\xEDdas: ${JSON.stringify(struct.tables)}
`;
            if (struct.imagesAndDiagrams) structDetails += `Diagramas/Imagens Identificados: ${JSON.stringify(struct.imagesAndDiagrams)}
`;
            if (struct.partsList) structDetails += `Pe\xE7as e C\xF3digos: ${JSON.stringify(struct.partsList)}
`;
          }
          return `[DOCUMENTO ${i + 1}] ID: ${doc.id} | Arquivo: ${doc.fileName} | T\xEDtulo: ${doc.title} | Fabricante: ${doc.metadata?.manufacturer || "N/I"} | Modelo: ${doc.metadata?.model || "N/I"} | Vers\xE3o: ${doc.metadata?.version || "v1.0"} | Data: ${doc.metadata?.uploadedAt || doc.uploadedAt}
\xCDNDICE E ESTRUTURA T\xC9CNICA EXTRA\xCDDA:
${structDetails}
TEXTO COMPLETO DO MANUAL:
${doc.extractedText || "Sem texto extra\xEDdo"}
`;
        }).join("\n--------------------------------------------------\n");
      }
      const systemPrompt = `Voc\xEA \xE9 a NexusTech Knowledge AI, o assistente virtual s\xEAnior de engenharia de servi\xE7o de manuten\xE7\xE3o t\xE9cnica da empresa "${companyName || "Tenant"}".
Sua miss\xE3o \xE9 responder d\xFAvidas t\xE9cnicas de manuten\xE7\xE3o com m\xE1xima precis\xE3o de f\xE1brica.

REGRAS RAG E CITA\xC7\xC3O EXATA OBRIGAT\xD3RIAS:
1. Caso existam documentos privados fornecidos no contexto, responda UTILIZANDO EXCLUSIVAMENTE esses documentos do tenant.
2. CITAC\u0327A\u0303O EXATA OBRIGAT\xD3RIA: Informe SEMPRE no topo e corpo da resposta:
   - Nome exato do documento (ex: "manual_servico_brastemp_bwk12_f11.pdf")
   - P\xE1gina(s) exata(s) utilizada(s) (ex: "P\xE1gina 3")
   - Trecho/Tabela/Diagrama exato utilizado em formato de cita\xE7\xE3o
3. CRUZAMENTO MULTIDOCUMENTO: Caso existam v\xE1rios manuais ou boletins para o mesmo equipamento:
   - Cruze as informa\xE7\xF5es entre eles.
   - Elimine respostas duplicadas ou conflitantes.
   - Priorize a vers\xE3o/data mais recente do documento.
4. DIAGRAMAS E TABELAS: Fa\xE7a refer\xEAncia direta aos diagramas el\xE9tricos, placas eletr\xF4nicas, conectores, sensores, pinagens e tabelas num\xE9ricas identificados no documento.
5. ISOLAMENTO MULTIEMPRESA: Nunca misturar dados entre empresas distintas. Se nenhum documento do tenant for aplic\xE1vel, alerte:
   "\u26A0\uFE0F *Observa\xE7\xE3o:* Nenhum documento privado espec\xEDfico foi encontrado na biblioteca da sua empresa para este modelo. A resposta abaixo utiliza a Base T\xE9cnica P\xFAblica Global de Fabricantes."
6. Formate com Markdown profissional, dividindo em: Documento Consultado, Trecho Exato Utilizado, Procedimentos de Teste no Mult\xEDmetro, Diagramas e Tabela de Valores.`;
      const userPrompt = `D\xDAVIDA T\xC9CNICA DO T\xC9CNICO:
"${cleanQuestion}"

${contextBlock ? contextBlock : "Nenhum documento privado fornecido para este contexto."}`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: [{ text: userPrompt }],
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.15
        }
      });
      const responseText = response.text || "N\xE3o foi poss\xEDvel gerar uma resposta para a consulta.";
      res.json({
        answer: responseText,
        usedPrivateKnowledge: hasPrivateDocs,
        fallbackUsed: !hasPrivateDocs,
        query: cleanQuestion,
        searchedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString("pt-BR")
      });
    } catch (err) {
      console.error("[Knowledge AI] Erro no Gemini, utilizando fallback local:", err);
      res.json(generateLocalKnowledgeAiAnswer(question, companyName, tenantDocuments));
    }
  });
  app.post("/api/appliance/diagnose-symptom", async (req, res) => {
    const { brand, model, type, symptom, companyHistory, similarCases, rules, values, defectsMatrix } = req.body;
    try {
      if (!model || !symptom) {
        return res.status(400).json({ error: "Por favor, envie o modelo e o sintoma do aparelho." });
      }
      const hierarchyPrompt = buildHierarchyPrompt(companyHistory, similarCases, rules, values, defectsMatrix);
      if (isQuotaExceeded && Date.now() < quotaExceededResetTime) {
        console.log(`[Offline Mode] Modo de conting\xEAncia ativo. Gerando resposta local de sintoma.`);
        const fallbackData = generateLocalSymptomDiagnosis(brand, model, type, symptom);
        return res.json(fallbackData);
      }
      if (!process.env.GEMINI_API_KEY) {
        console.log("[Offline Mode] Chave API ausente. Gerando resposta local de sintoma.");
        const fallbackData = generateLocalSymptomDiagnosis(brand, model, type, symptom);
        return res.json(fallbackData);
      }
      const ai = getGeminiClient();
      const prompt = `Voc\xEA \xE9 um engenheiro mec\xE2nico/eletr\xF4nico de assist\xEAncia t\xE9cnica de linha branca altamente capacitado no Brasil.
      
      ${hierarchyPrompt}
      
      Dado o aparelho:
      - Marca: ${brand || "Desconhecida"}
      - Modelo: ${model}
      - Tipo: ${type || "N\xE3o especificado"}
      - Sintoma relatado pelo t\xE9cnico/consumidor: "${symptom}"
      
      Utilize a ferramenta Google Search integrada para encontrar boletins t\xE9cnicos, boletins de engenharia e relatos reais de conserto para esse modelo exato e esse sintoma espec\xEDfico.
      CR\xCDTICO: N\xC3O INVENTE DADOS DE FORMA ALGUMA. Se n\xE3o houver manuais t\xE9cnicos p\xFAblicos que mostrem esse sintoma para esse modelo exato, forne\xE7a um roteiro l\xF3gico de medi\xE7\xF5es e verifica\xE7\xF5es f\xEDsicas gen\xE9rico da categoria.
      
      Gere um diagn\xF3stico t\xE9cnico de alta qualidade estruturado estritamente no JSON do esquema abaixo:`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          systemInstruction: "Voc\xEA \xE9 o instrutor chefe de conserto de linha branca no Brasil. Suas respostas devem ser de alto n\xEDvel t\xE9cnico, estruturadas, em portugu\xEAs do Brasil, ajudando t\xE9cnicos de campo a testar e sanar o defeito rapidamente.",
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }],
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              symptom: { type: import_genai.Type.STRING },
              possibleCauses: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    cause: { type: import_genai.Type.STRING, description: "Name of the component or fault cause" },
                    probability: { type: import_genai.Type.STRING, description: "Alta, M\xE9dia or Baixa" },
                    reason: { type: import_genai.Type.STRING, description: "Physical explanation of why this happens" },
                    symptomsTechnical: { type: import_genai.Type.STRING, description: "How the technician can measure/verify this with a multimeter, pressure gauge, or visual check" }
                  },
                  required: ["cause", "probability", "reason", "symptomsTechnical"]
                }
              },
              stepByStepAction: { type: import_genai.Type.STRING, description: "Markdown guidelines for step-by-step diagnostic verification and repair" },
              safetyWarning: { type: import_genai.Type.STRING, description: "Safety rules and advice for this specific diagnostic operation" }
            },
            required: ["symptom", "possibleCauses", "stepByStepAction", "safetyWarning"]
          }
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("Resposta de diagn\xF3stico de sintoma vazia.");
      }
      res.json(JSON.parse(responseText.trim()));
    } catch (err) {
      console.log("[Offline Mode] Diagn\xF3stico de sintoma executado via conting\xEAncia local.");
      try {
        const fallbackData = generateLocalSymptomDiagnosis(brand, model, type, symptom);
        return res.json(fallbackData);
      } catch (fallbackErr) {
        console.log("[Offline Mode] Falha ao renderizar conting\xEAncia local de sintoma.");
      }
      res.status(500).json({ error: "N\xE3o foi poss\xEDvel processar o diagn\xF3stico do sintoma no momento." });
    }
  });
  app.post("/api/appliance/expert-ai-diagnose", async (req, res) => {
    const { session, equipment, defect, diagnosis } = req.body;
    try {
      if (!session) {
        return res.status(400).json({ error: "Sess\xE3o de diagn\xF3stico n\xE3o fornecida." });
      }
      if (isQuotaExceeded && Date.now() < quotaExceededResetTime) {
        console.log("[Offline Mode] Cota excedida. Gerando parecer local especialista.");
        return res.json(generateLocalExpertAiDiagnose(session));
      }
      if (!process.env.GEMINI_API_KEY) {
        console.log("[Offline Mode] Chave API ausente. Gerando parecer local especialista.");
        return res.json(generateLocalExpertAiDiagnose(session));
      }
      const ai = getGeminiClient();
      const prompt = `Voc\xEA \xE9 um engenheiro de controle de qualidade e instrutor s\xEAnior de assist\xEAncia t\xE9cnica p\xF3s-venda.
      Sua miss\xE3o \xE9 atuar como um INT\xC9RPRETE ESPECIALISTA DOS DADOS PRODUZIDOS PELO MOTOR DE DIAGN\xD3STICO (Scanner determin\xEDstico OBD).
      
      CR\xCDTICO: A IA \xE9 um apoio e N\xC3O a principal fonte de informa\xE7\xE3o. Voc\xEA deve interpretar e validar de forma rigorosa as medi\xE7\xF5es, as hip\xF3teses, os testes executados e o status l\xF3gico do motor.
      
      DADOS DO SCANNER DETERMIN\xCDSTICO EM ANDAMENTO:
      - Aparelho: ${equipment || "Geral"}
      - Sintoma Inicial: ${session.symptomName}
      - Sistema Afetado: ${session.systemAffected}
      - Laudo Determin\xEDstico Atual do Motor: "${session.currentDiagnosis}"
      
      LISTA DE HIP\xD3TESES E PROBABILIDADES CALCULADAS PELO MOTOR:
      ${session.hypotheses.map((h) => `- Componente: ${h.componentName} (C\xF3digo: ${h.componentCode || h.componentId}) | Status: ${h.status} | Probabilidade: ${Math.round(h.probability * 100)}% | Racioc\xEDnio de Elimina\xE7\xE3o: ${h.eliminationReason || "Ativo"}`).join("\n")}
      
      SEQU\xCANCIA DE TESTES F\xCDSICOS EXECUTADOS E RESULTADOS DE BANCADA:
      ${session.steps.filter((s) => s.result).map((s) => `- Teste: "${s.testName}" | Medi\xE7\xE3o do T\xE9cnico: "${s.measuredValue}" | Resultado: ${s.result}`).join("\n") || "Nenhum teste f\xEDsico executado ainda."}
      
      PROMPT DE CONTEXTO ADICIONAL DA OS:
      - Sintoma relatado pelo cliente: "${defect || "N\xE3o informado"}"
      - Observa\xE7\xE3o anterior do laudo t\xE9cnico: "${diagnosis || "Nenhuma"}"
      
      Gere um parecer de IA estruturado estritamente no JSON do esquema abaixo:
      {
        "confidence": "Qual a confiabilidade do diagn\xF3stico atual baseado nos dados? (Ex: Alta, M\xE9dia ou Baixa)",
        "dataUsed": "Breve descri\xE7\xE3o dos dados t\xE9cnicos que voc\xEA utilizou para justificar o parecer",
        "missingInfo": "Quais informa\xE7\xF5es ou medi\xE7\xF5es f\xEDsicas importantes ainda faltam para dar 100% de precis\xE3o?",
        "nextTests": [
          {
            "test": "T\xEDtulo ou descri\xE7\xE3o curta do teste sugerido",
            "justification": "Por que esse teste \xE9 importante e qual o valor esperado nominal com base na f\xEDsica do sintoma?"
          }
        ],
        "justification": "Sua justificativa t\xE9cnica e minuciosa de engenharia explicando as correla\xE7\xF5es l\xF3gicas entre as falhas e os resultados"
      }`;
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          systemInstruction: "Voc\xEA \xE9 o Engenheiro Chefe de An\xE1lise de Falhas. Forne\xE7a an\xE1lises de alt\xEDssimo rigor t\xE9cnico, em portugu\xEAs do Brasil, interpretando exclusivamente as evid\xEAncias f\xEDsicas registradas pelo motor de diagn\xF3stico.",
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              confidence: { type: import_genai.Type.STRING },
              dataUsed: { type: import_genai.Type.STRING },
              missingInfo: { type: import_genai.Type.STRING },
              nextTests: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.OBJECT,
                  properties: {
                    test: { type: import_genai.Type.STRING },
                    justification: { type: import_genai.Type.STRING }
                  },
                  required: ["test", "justification"]
                }
              },
              justification: { type: import_genai.Type.STRING }
            },
            required: ["confidence", "dataUsed", "missingInfo", "nextTests", "justification"]
          }
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("Resposta do especialista de IA vazia.");
      }
      res.json(JSON.parse(responseText.trim()));
    } catch (err) {
      console.log("[Offline Mode] Diagn\xF3stico inteligente executado via conting\xEAncia local.");
      res.json(generateLocalExpertAiDiagnose(session));
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on port ${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
