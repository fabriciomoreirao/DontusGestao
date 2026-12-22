# Dontus — Central de Operações

Sistema integrado para a jornada operacional da Dontus, com interface React/Vinext, API em C# com ASP.NET Core 10 e banco PostgreSQL 17. O ambiente local completo roda em containers Docker.

## Executar com Docker

Pré-requisito: Docker Desktop com o mecanismo Linux iniciado.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Depois da inicialização:

- aplicação: http://localhost:3000
- API: http://localhost:8080/api/operations
- OpenAPI: http://localhost:8080/openapi/v1.json
- saúde da API: http://localhost:8080/health/ready
- PostgreSQL: `localhost:5432`
- pgAdmin: http://localhost:5050

Se o sistema for acessado por túnel ou proxy externo, informe apenas o domínio
autorizado em `APP_ALLOWED_ORIGINS` (sem `https://`). Alterações nessa variável
exigem reconstruir o contêiner web.

A API aplica automaticamente as migrations do Entity Framework na inicialização. Na primeira tela, use a ação administrativa de carga demonstrativa para inserir dados de exemplo; nada é carregado silenciosamente.

### Atualização em tempo real

Os filtros antes limitados ao mês permitem selecionar **De** e **Até**, incluindo
os dois dias no horário de Brasília, atravessar meses/anos ou limpar os limites.
O período do quadro fica nas ações da funcionalidade, ao lado de **Indicadores**.
Os controles quebram linha em telas menores e o cabeçalho global mantém a navegação.
Os quadros CRM e Kanban exibem inicialmente **10 cards por coluna**. **Ver mais**
acrescenta dez cards naquela coluna e informa quantos ainda estão ocultos. Pesquisa
e filtros consideram todos os registros; contadores e totais continuam completos.
Listas, indicadores, totais e painel público usam o período informado. Em
Comissões, as faixas continuam sendo calculadas por competência e as confirmações
são separadas por mês, mesmo quando a consulta abrange vários meses.

Em **Contas estratégicas**, **Abrir acompanhamento** mantém a evolução,
agendamentos, conferência e finalização dentro da própria unidade, sem criar um
card em Acompanhamentos. Os vínculos antigos continuam disponíveis pela unidade.
Nas interações da rede, os comentários e contatos manuais ficam em **Comentários**.
Atualizações internas e demais alterações aparecem em **Histórico**, recolhido
inicialmente, com contagem e expansão próprias. Os registros anteriores são preservados.
No **Processo seletivo**, o quadro usa as etapas do processo, com etapas padrão
quando não houver configuração, e mantém visíveis candidaturas de etapas antigas.
O card mostra contato, currículo e evolução, com **Agendar entrevista** no topo.
No **CRM Comercial**, confirmar o ganho mantém a escolha de exibir a venda na TV.
Depois, selecione somente o tipo de acompanhamento: **Enviar sem agendamento**
encaminha o card sem exigir ID e versão nem criar um compromisso. **Verificar
horários disponíveis** mantém as regras de dias úteis, feriados, bloqueios e três
compromissos por horário. Ao selecionar o horário, **Agendar e enviar** abre o
modal de versão, ID e **Tipo de agendamento**, com os tipos ativos cadastrados nas
configurações da Agenda. O backend valida o tipo selecionado e o status
**Agendado**; reserva, encaminhamento e atualização do cliente são confirmados
juntos. Falhas aparecem no modal, preservam o preenchimento e desfazem a operação.
O encaminhamento também permite preencher **Observação comercial**, com ou sem
agendamento. O texto é preservado no acompanhamento de destino e aparece no mesmo
bloco **Observação da venda** usado na venda direta. No agendamento, essa observação
pode ser revisada no modal, junto aos dados do cliente.
Na **Agenda**, somente os status **Agendado** e **Concluído** ocupam o horário do
responsável; os demais liberam esse horário. A troca para um status que ocupa
horário também verifica conflitos.

Nos **Acompanhamentos de ativação e retenção**, as features de base contratada,
em uso e Plus permanecem visíveis nos cards a partir de **Acompanhamento**, inclusive
na conferência e após o encerramento. As seleções são preservadas nas mudanças de
etapa e só podem ser alteradas em **Acompanhamento** ou **Conferência**, com
salvamento automático e validação da regra pelo servidor.
Nos indicadores desses acompanhamentos, a aba **Evolução de features** mostra
cada alteração, scores, funcionalidades, responsável e autor. Os filtros usam a
data da evolução e o responsável registrado naquele momento. Registros antigos
sem responsável no histórico usam o responsável atual, com essa indicação na tela.

Os indicadores do **CRM Retenção** reconhecem como sucesso o envio para onboarding,
as etapas configuradas como ganho e os encaminhamentos registrados. O período é
o mesmo do kanban: criação ou última atualização do card. Totais e resultados por
colaborador consideram todos os registros filtrados antes da paginação.

As listas oferecem o seletor **10 / 30 / 50 / 100** no canto superior esquerdo,
com dez registros por padrão e retorno a dez ao reabrir a página. Pesquisa, filtros
e indicadores consideram o conjunto completo antes da paginação. O WhatsApp e o
histórico de acessos aplicam o tamanho escolhido também na consulta ao servidor.
Os quadros de cards mantêm sua visualização própria.
A tela de Clientes inclui a base autorizada completa, além do antigo limite de
1.000 cadastros. Listas que já consultam páginas no servidor preservam sua navegação.

Ao clicar em **Agendar** nos cards de Acompanhamentos, o formulário permite
selecionar o **Tipo** entre os cadastros ativos da Agenda, sem escolher o tipo
automaticamente pela etapa. Kick off, Treinamento e Alinhamento único também
pedem essa seleção antes de confirmar. Nenhum novo tipo é criado por essas ações.
Clicar em uma célula vazia do calendário
abre o formulário com a data e, nas visões Semana e Dia, o horário selecionados.

Na Fila de espera, **Contato feito** mostra dez registros por página, com
**Anterior** e **Seguinte**. Pesquisa e filtros consideram todos os contatos.

No Chat interno, digite **@** para selecionar um participante por mouse ou pelas
setas e Enter. A mensagem destaca o nome e avisa o participante marcado, inclusive
em conversas silenciadas. As marcações acompanham os rascunhos e são validadas
pelo servidor; a migration `InternalChatMentions` guarda os vínculos na mensagem.

Novas tarefas ficam atribuídas ao criador quando não há um responsável explícito.
Salvar os dias de uma política de SLA recalcula os prazos das tarefas vinculadas
desde a criação, conforme os dias e horários úteis cadastrados. O card e o topo
do modal usam a nova data do SLA, inclusive quando existe um prazo antigo de entrega.

Somente coordenadores com edição podem usar o botão amarelo **Gerar prioridade**,
ao lado de Agendar. Ele envia um aviso ao
responsável, aprovador e coordenadores do setor atual. O aviso oferece somente
**Ver tarefa**, registra a leitura e abre a tarefa correspondente. A ação fica no
histórico e respeita as permissões de edição e a versão da tarefa. O card mostra
**Prioridade solicitada** em amarelo, e o modal identifica o solicitante junto à
data de entrega, incluindo solicitações já registradas antes deste ajuste.

Em **Atendimentos**, a lista exibe dez registros por página, com **Anterior** e
**Seguinte**. A pesquisa e os filtros consideram os registros carregados e retornam
à primeira página; a última página se ajusta após exclusões. Somente as dez linhas
visíveis são renderizadas, e a consulta às fotos dos responsáveis reutiliza um índice.

O **WhatsApp** carrega seus dados somente ao abrir o módulo, sem bloquear a carga
inicial ou as gravações das outras telas. A caixa de entrada consulta dez conversas
por página no servidor, com pesquisa e permissões aplicadas antes da paginação.
Cada linha traz uma prévia; a conversa aberta carrega as cinquenta mensagens mais
recentes. **Mostrar mensagens anteriores** busca mais cinquenta usando a última
referência exibida, inclusive quando várias mensagens têm o mesmo horário.
Os indicadores consultam o período separadamente, sem baixar o histórico de mensagens,
e a tabela do relatório também mostra dez registros por página.

No **Chat interno**, a última mensagem enviada com confirmação de leitura mostra **Visualizado: hoje/ontem/data às horário**, no horário de Brasília. Grupos informam leituras parciais. O primeiro registro de leitura de cada mensagem é preservado; a migration `InternalChatReceiptsAndReactions` conserva a última confirmação disponível dos registros antigos, pois o histórico anterior não armazenava horários individuais.

Use **Reagir à mensagem** para escolher um emoji. Cada participante pode manter uma reação por mensagem, trocar o emoji ou clicar novamente para remover. Os totais e os nomes dos participantes acompanham a sincronização, respeitando o acesso privado à conversa. Mensagens excluídas deixam de exibir reações.

O papel de parede ocupa somente a área das mensagens e se ajusta ao quadro da conversa, sem repetir ou crescer com o histórico. Em **Chat interno**, o atalho superior **Alterar imagem de fundo** também abre a personalização do chat; as demais telas mantêm seu fundo próprio.

A sincronização informa as versões dos registros já carregados. A API consulta somente metadados dos registros inalterados e mantém currículos, imagens e documentos fora das respostas incrementais; registros novos ou alterados continuam completos. As verificações de acesso continuam no servidor, inclusive por identidade nas comissões. Consultas de identidade, agenda, distribuição de CS e listas de colaboradores selecionam os campos necessários, sem carregar imagens e capas do banco. A carga inicial mantém os dados completos.

As requisições internas da operação aguardam até **120 segundos** por padrão, incluindo o carregamento inicial, o chat e os formulários. Configure `API_REQUEST_TIMEOUT_SECONDS` (30–600 segundos) para ajustar o prazo. As consultas ao PostgreSQL usam `DATABASE_COMMAND_TIMEOUT_SECONDS` (padrão 90 segundos). Recrie os serviços web e api após alterar essas variáveis; proxies externos também precisam permitir esse prazo. A desconexão do cliente cancela a requisição pendente ao backend.

A validação da sessão de login pode usar Redis como cache: configure `REDIS_CONNECTION_STRING` (por exemplo, `endpoint-primario:6379`; acrescente `,ssl=true` se o Redis exigir TLS) e recrie o serviço api. Cada sessão fica no Redis por até 120 minutos; logout, bloqueio, exclusão, edição de colaborador e recuperação de senha removem as sessões do usuário na hora. Sem a variável, ou com o Redis indisponível, a API valida a sessão no PostgreSQL normalmente. O Redis é usado somente para a sessão; os demais caches continuam na memória da API.

O workspace mantém uma conexão WebSocket autenticada em `/api/realtime`, na mesma origem da aplicação (`wss` em HTTPS). O chat e o snapshot operacional atualizam após mudanças, sem as antigas consultas a cada 1,5 e 10–15 segundos. Avisos de chat chegam somente às conexões dos participantes; o socket não transporta mensagens, arquivos ou credenciais. As projeções HTTP continuam aplicando as permissões de cada usuário. Rajadas de avisos são agrupadas em filas independentes: o chat pode atualizar durante uma gravação ou consulta operacional. Suas ações retornam apenas a conversa alterada; respostas antigas não substituem dados mais recentes.

O **Chat interno** oferece contadores vermelhos com a soma das mensagens não lidas em **Conversas**, **Grupos** e **Arquivadas**, sem filtro de lembretes. Arquivar não confirma leitura, e novas mensagens mantêm o arquivamento do destinatário. A leitura exige abrir a conversa com a janela em foco e chegar ao fim das mensagens; confirma somente até a última mensagem exibida. O horário de visualização registra a leitura real.

O campo de mensagem mantém os rascunhos em uma assinatura própria, sem redesenhar o histórico a cada tecla. Ao abrir uma conversa, são exibidas as 100 mensagens mais recentes. **Mostrar mensagens anteriores** revela o histórico já carregado em lotes de 100 e mantém a posição da rolagem; depois, o carregamento busca os períodos anteriores. Trocar de conversa preserva o texto, e uma falha de envio restaura a mensagem junto do que foi digitado enquanto aguardava.

Ao enviar texto, a mensagem aparece imediatamente com **Enviando…** até a confirmação
do servidor. A confirmação acrescenta somente a mensagem enviada, preserva o histórico
e evita duplicatas. A digitação também evita recalcular o layout dos formulários e
dos controles de todas as mensagens a cada tecla.

Em **Acompanhamentos**, os cards de CS permanecem na etapa gravada independentemente dos dias decorridos. O limite da carga geral não remove clientes antigos; usuários com consulta ao módulo veem os cards autorizados e podem filtrar explicitamente o responsável. Ao informar um ID já existente em Ativação, **Abrir card existente** localiza sua etapa, limpa os filtros e abre os detalhes, preservando o histórico. **Tarefas** apresenta o quadro logo após o cabeçalho, sem a faixa de indicadores resumidos.

Uma conexão PostgreSQL `LISTEN/NOTIFY` por instância da API recebe mudanças após o commit, inclusive de outras instâncias e integrações. A migration `RealtimeNotifications` instala os gatilhos; sessões, auditoria e histórico não geram recargas gerais. As capas dos perfis ficam na consulta dedicada do perfil. Os registros de RH ainda podem conter anexos grandes, mas deixam de ser baixados periodicamente.

Docker e `npm start` usam `server/start.mjs`, que inicia o servidor Vinext e encaminha o upgrade do WebSocket à API com a sessão existente. O modo `npm run dev` usa o mesmo encaminhamento pelo Vite. Proxies externos devem preservar `Host` e encaminhar `Upgrade`/`Connection` para a porta web, com timeout acima de 75 segundos. Não é necessário publicar a porta da API nem configurar outro domínio ou token no navegador.

O cliente reconecta com espera progressiva, verifica heartbeat e recupera o estado após reconectar. Se o proxy não permitir WebSocket, há recuperação por HTTP a cada 60 segundos para a operação e 15 segundos para o chat, apenas com a aba visível. Conexões saudáveis não fazem essas consultas periódicas. O indicador superior mostra **Em tempo real** quando conectado. Validação de sessão ocorre também durante a conexão; logout/expiração encerram o acesso.

A carga inicial mantém o snapshot completo. Gravações e sincronizações seguintes informam as versões dos cards já carregados e recebem apenas os cards alterados e os IDs removidos, evitando retransmitir fotos, currículos e documentos sem alteração. A autorização continua sendo recalculada no servidor; registros que deixarem de ser visíveis também são retirados do navegador. Clientes sem o mapa de versões continuam recebendo o formato completo.

### Acesso ao PostgreSQL pelo pgAdmin

O Compose inicia o pgAdmin em `http://localhost:5050`. O login padrão é
`admin@dontus.com.br` e a senha é `dontus_pgadmin_change_me`; altere
`PGADMIN_EMAIL` e `PGADMIN_PASSWORD` no `.env`.

O servidor **Dontus PostgreSQL** já aparece cadastrado. Ao abri-lo, informe a senha
definida em `POSTGRES_PASSWORD`. O banco é `dontus`, o usuário é `dontus` e o host
interno é `database`. Exclusões feitas diretamente no pgAdmin não passam pelas
regras de negócio nem pela auditoria da aplicação e podem ser irreversíveis.

### Anexos privados na AWS

Os protocolos das tarefas são gerados automaticamente no formato `TAA0001` (por exemplo, `T260001`).
Os anexos usam o bucket S3 privado e links temporários de 10 minutos. Nas tarefas,
uma indisponibilidade ou recusa de permissão do S3 ativa a contingência no banco
para arquivos pequenos e em disco privado para arquivos grandes.
Os downloads continuam exigindo acesso à tarefa e permitem leitura por intervalos
para vídeos. As listas carregam somente metadados; os bytes são lidos ao abrir o
arquivo. A migration `TaskAttachmentDatabaseFallback` cria a tabela e a exclusão
do anexo remove também sua cópia no banco. Inclua essa tabela nos backups.

Na criação, no card e nos comentários, selecione imagens, vídeos, planilhas,
documentos e outros formatos permitidos: até dez arquivos por seleção, sem limite
de tamanho imposto pelo sistema. O envio
é dividido em lotes, e apenas os arquivos pendentes permanecem selecionados se
ocorrer uma falha. A tarefa e o comentário já criados são reutilizados na tentativa
seguinte. Arquivos de tentativas antigas que falharam precisam ser reenviados.

A aplicação não recebe chaves da AWS: o cliente S3 informa só a região e o SDK
resolve as credenciais sozinho. No ECS vale a task role do serviço, com
`s3:GetObject`, `s3:PutObject` e `s3:DeleteObject` no bucket de `AWS_S3_BUCKET`.
Localmente, o `docker-compose.yml` monta a pasta `.aws` do seu usuário, somente
leitura, no container da API, e o SDK usa o perfil `default` dela (altere a pasta
com `AWS_PROFILE_DIR`). Esse perfil precisa de acesso a esse bucket. Nunca
coloque chaves da AWS no `.env`, em conversas, documentação ou código-fonte.

### Arquivos grandes e armazenamento persistente

Marketing, comentários, RH, cancelamentos, perfis, Portal e currículos usam envio
em partes de 8 MiB. O tamanho do arquivo completo não recebe um teto artificial.
Os cards guardam referências privadas em vez de vídeos e documentos em base64.
Uploads multipart das demais ferramentas atravessam o proxy por streaming;
Tarefas, Sugestões e formulários LIA usam disco temporário e S3 multipart.

O ticket e cada trecho confirmado desses uploads são gravados no PostgreSQL,
nas tabelas `workspace_files` e `workspace_file_chunks`, antes da resposta ao
cliente. A conclusão valida a sequência e o tamanho de todos os trechos. Assim,
outra instância pode continuar o envio e recuperar o arquivo após um reinício.
Inclua as duas tabelas nos backups. Arquivos legados ainda presentes no cache
são preservados automaticamente, sem depender de uma visualização do usuário.

O volume **dontus_workspace_files**, montado em `/app/workspace-files`, também
precisa ser preservado. Além do cache, ele contém a contingência de anexos grandes
quando o S3 está indisponível. O workflow ECS verifica um EFS gravável nesse
caminho e, quando não há volume dedicado, reutiliza o volume privado de arquivos
já existente. A publicação é interrompida se não houver armazenamento persistente.
Em outro ambiente, use armazenamento persistente nesse caminho ou `WorkspaceFiles:Path`.
O espaço disponível e restrições dos provedores externos continuam se aplicando.

### Anexos, contatos e metas

Os comentários operacionais oferecem o clipe **Anexar arquivo**. Imagens, vídeos,
PDFs, Excel e outros formatos ficam vinculados à mensagem e aparecem ao lado do
texto. Os comentários desses módulos aceitam até dez arquivos por comentário,
sem teto por arquivo ou total. Tarefas, Sugestões e Chat também aceitam arquivos
grandes. Os comentários de Sugestões usam o mesmo clipe e as regras
dos demais comentários operacionais. Arquivos de imagem e mídia podem ser abertos; planilhas e outros tipos
são baixados com o nome original. Encaminhamentos do Portal e os arquivos de
Marketing também aceitam outros formatos. Imagens de capa e de perfil mantêm
seus campos específicos.

O ícone verde junto dos telefones e o botão das tarefas abrem o **WhatsApp do
computador**, usando o número internacional. Números brasileiros com DDD recebem
o prefixo 55. A pesquisa superior apresenta os campos do registro e seu histórico
em formato legível, sem mostrar a descrição técnica em JSON.

Em **Metas → Criar meta**, informe nome, tipo, valor a atingir, período diário,
mensal ou anual, data inicial, colaborador, setor e observação. Os tipos definidos
são valor de vendas, quantidade de vendas ganhas no CRM comercial, indicações
enviadas pelo Portal e média dos scores de acompanhamento. O início informado é
preservado; períodos mensais e anuais terminam no último dia do mês ou ano. O
vendedor e o setor do registro determinam o escopo das vendas; indicações usam o
colaborador e setor de origem. Os scores incluem Base e Plus do CS e unidades
ativas das contas estratégicas. A tela, seus indicadores e o painel externo
calculam o mesmo progresso e mostram **Meta batida** a partir de 100%. No painel
externo, a aba **Metas** também participa da rotação quando há metas no período.

Nas metas de valor ou quantidade de vendas, selecionar o setor Comercial libera
**Funis comerciais**, com **Todos os funis** ou marcação de um ou mais funis.
Ao marcar um funil de módulos, o campo **Módulos** permite todos ou vários planos
do produto Módulos. Nesse funil, a quantidade conta cada card ganho uma vez e o
valor soma somente os itens correspondentes, considerando preço e quantidade.
Os demais funis marcados entram integralmente na mesma meta. O filtro acompanha
a criação e a edição e vale na tela de metas, nos indicadores e no painel externo.
Metas anteriores mantêm o cálculo original. As opções usam os catálogos ativos;
funis e módulos inativos já vinculados continuam preservados na edição e no
cálculo. Os cards do cadastro têm espaçamentos e dimensões menores.

A competência de CS considera o início efetivo do acompanhamento. Na LIA, o cliente
entra na comissão desde o onboarding, pela data inicial informada ou pela criação
do card quando não há data. Datas informadas inválidas não geram novos lançamentos.
Decisões de comissão já aprovadas ou reprovadas preservam sua competência histórica. Cancelamentos usam a data da
solicitação para os indicadores e o valor do card como recuperação de registros
antigos. O seletor de documentos do cancelamento faz o envio pela própria seta.
A reserva da sala exige escolher o tipo cadastrado do compromisso.

## Usuários, grupos e permissões

Em **Colaboradores → Editar → Restrição de horário de acesso**, ative o controle e configure os dias e intervalos permitidos no horário de Brasília. É possível separar pausas ou definir turnos que terminam no dia seguinte. O servidor valida o expediente no login, nas requisições e nas conexões em tempo real; ao encerrar o intervalo, a interface retorna ao login com **Acesso proibido fora do expediente.** Cadastros existentes permanecem sem restrição até a configuração ser ativada.

Em **Acesso de Suporte**, o botão de acesso à base abre um modal central que exige **motivo cadastrado** e **descrição** antes da liberação. **Configuração** organiza os motivos em abas por setor, usando os setores de Colaboradores/Cadastros; novos setores aparecem automaticamente. Gestores podem cadastrar, renomear, mover e inativar motivos. Na liberação da base, inclusive para administradores, o servidor aceita somente motivos de setores ativos vinculados ao colaborador, incluindo vínculos secundários. Colaboradores de vários setores recebem a união dos motivos permitidos. **Histórico de acesso** filtra datas inclusivas de Brasília, responsável, motivo e identificação do cliente, com paginação. Os registros preservam o nome do motivo na data do acesso, o responsável autenticado e o usuário de destino; senhas e URLs de login não são gravadas. Cadastre ao menos um motivo ativo para liberar o primeiro acesso.

O primeiro usuário administrativo é definido por `LOCAL_USER_EMAIL` e `LOCAL_USER_NAME`. No ambiente padrão, ele é `gestor@dontus.local`.

Na tela **Administração**:

1. crie um grupo;
2. abra o grupo e marque as permissões por tela;
3. cadastre o usuário com o mesmo e-mail utilizado no login;
4. associe um ou mais grupos ao usuário.

A opção **Acesso total ao sistema** concede todas as telas, ações, capacidades e configurações, incluindo o cadastro de links do Portal e novos cadastros. A autorização é resolvida no servidor pelo vínculo ativo com o grupo de sistema Administradores e atualizada a cada requisição; nomes de cargo ou de outros grupos não concedem acesso total.

As permissões disponíveis por tela são visualizar, criar, editar, aprovar e administrar. Um usuário em vários grupos recebe a união das permissões. Usuários não cadastrados ou inativos recebem acesso negado pela API.

No menu da conta, **Perfil** abre os dados do próprio colaborador e permite alterar capa, biografia e frase, mesmo sem permissão de Administração ou de escrita no Chat interno. A capa aceita PNG, JPEG e WebP sem limite de tamanho imposto pelo sistema; a biografia aceita 900 caracteres e a frase, 180. **Salvar perfil** confirma o resultado na própria janela. O conteúdo permanece ao fechar e reabrir, incluindo perfis cadastrados anteriormente. A consulta de colegas pelo chat abre o perfil em modo de leitura; somente o titular pode editar o próprio conteúdo. Falhas de carregamento exibem **Tentar novamente**.

Na tela de grupos, o módulo **Tarefas** também oferece permissões específicas para cancelar, alterar status, prioridade ou SLA, encaminhar, assumir, transferir responsabilidade, consultar outros usuários/setores, administrar cadastros e registrar comunicação com o cliente.

O módulo **Atendimento** possui capacidades próprias para enviar mensagens, registrar notas internas, atribuir e transferir conversas, supervisionar outros setores e administrar canais, números WhatsApp e cadastros do chat.

Os campos de responsável nos módulos operacionais consultam uma lista própria de colaboradores ativos e não bloqueados, com seus setores principal e secundários. A busca por nome funciona também para perfis com acesso somente ao módulo, sem exigir Administração ou acesso total. Os dados administrativos dos colaboradores continuam protegidos. Agenda, Tarefas, WhatsApp, Comissões e Indicações mantêm as suas regras específicas de seleção e acesso.

O menu expansível **Cadastros** reúne os submenus Setores, Tipos de tarefa, Prioridades, Status, Políticas de SLA e Colaboradores. A tela possui permissão própria de consulta e administração por grupo.

## Agenda e reservas do Portal

Em **Repetir compromisso → Escolher datas**, marque os dias no calendário; navegue entre meses para escolher datas não consecutivas. O compromisso é criado na data principal e nas datas marcadas, sem duplicações, mantendo horário de Brasília, duração, responsável e colaboradores. Se houver conflito em qualquer data, nenhum compromisso do lote é salvo. A opção está disponível na Agenda, nos agendamentos rápidos e nas novas reservas de sala pelo Portal. A agenda de sala utiliza a largura disponível e quadrados maiores, com rolagem horizontal da grade em telas pequenas.

Cada setor recebe uma agenda automaticamente, tanto nos cadastros de Colaboradores quanto em Tarefas. Em **Colaboradores → Acesso às agendas**, selecione as agendas individuais de cada usuário. O vínculo funcional com um setor não concede acesso automático. Administradores e gestores de agenda mantêm acesso geral. A migração AgendaCalendarPermissions preserva uma única vez os acessos anteriores como permissões por agenda; alterações futuras de setor não modificam essas permissões.

Em **Compromisso**, o status aparece uma única vez. Somente o criador pode excluir o compromisso, inclusive quando outro usuário é responsável ou administra a agenda. Para repetições, **Excluir compromisso** remove apenas a ocorrência aberta e **Excluir série** remove todas as ocorrências vinculadas, após confirmação. As séries antigas consecutivas até o fim do mês são identificadas quando os detalhes coincidem e os registros foram criados juntos; registros ambíguos permanecem individuais. As visões **Dia** e **Semana** mostram uma régua de 30 minutos, com compromissos simultâneos lado a lado.

Nos quadros operacionais, o mês fica no filtro compacto da barra superior. Os cabeçalhos foram reduzidos para ampliar a área útil. Filtros nativos acompanham o tema escuro. Os avisos de erro ficam acima das janelas e permanecem até serem fechados.

Em **Chamados → Configurar IA**, o campo de modelo oferece **gpt-6-luna** e permite informar outros modelos. Os cards de chamados e acompanhamentos podem ser excluídos por usuários com permissão de edição. No formulário público, informar os seis dígitos de um ID cadastrado preenche empresa e WhatsApp; ambos continuam editáveis. Ao mudar o ID, os dados anteriores são limpos.

Em **Cadastros → Setores** e **Colaboradores → Setores**, selecione os coordenadores e o **Aprovador das tarefas**. A escolha aplica-se às tarefas existentes e futuras do setor atual. O aprovador aparece em seu próprio campo; novos cadastros não geram comentários técnicos com seu ID e os marcadores antigos ficam ocultos na lista de comentários. Participantes usam um seletor compacto com busca e múltiplas caixas de seleção. Anotações públicas de outros colaboradores abrem em modo de leitura. No acompanhamento de CS, o card mantém apenas a conferência e a escolha do responsável; as informações de rodízio ficam em **Indicadores de rodízio**, sem exigir versão ou posição na fila para encaminhar.

## Ficha do cliente

Na ficha 360 do cliente, a aba **Comercial** reúne os leads e oportunidades, comentários, follow-ups, interações e movimentações desde a qualificação, inclusive antes do ganho. A abertura pelo card usa o registro de origem quando ainda não há cliente cadastrado. A consolidação acompanha os vínculos entre qualificação, CRM, CS e LIA e o ID informado no encaminhamento; históricos antigos sem ID são relacionados pelo nome exato ou contato único. As interações também aparecem em **Comentários** e **Linha do tempo**, respeitando os módulos disponíveis ao usuário.

## Módulo de Tarefas

Os filtros de **Tarefas** e dos **Acompanhamentos de Ativação, Retenção, LIA e Chamados** ficam em uma linha nas telas largas e em até duas linhas nas demais larguras. Telas estreitas permitem rolagem horizontal apenas na barra de filtros. Nas tarefas, setor e comunicação com o cliente integram a mesma barra, preservando os filtros de busca, lembretes, prioridade, responsável e tarefas próprias.

Nos acompanhamentos de **Ativação** e **Retenção**, **Inserir cliente** permite informar a **Data de início do acompanhamento**. O botão **Editar** do card reabre o formulário preenchido para ajustar data, nome, ID, telefone, responsável e status, preservando o histórico e a etapa. A contagem usa dias do calendário de Brasília; registros antigos sem data usam a criação do card, sem reiniciar após edições. Encaminhamentos gravam a data inicial automaticamente.

Em **Portal Dontus → Consultar status de cliente encaminhado**, pesquise o ID completo para conferir cada setor, a situação do contato, o responsável e as datas. A consulta exige sessão autenticada e acesso ao Dashboard ou à Fila de espera.

Tarefas na **Fila do setor**, sem responsável individual, ficam visíveis para todos os membros do setor, inclusive vínculos secundários, sem exigir participação ou a capacidade de visualizar tarefas de terceiros. Criação, encaminhamento e comentários geram notificações para essa fila. Ao atribuir um responsável individual, os avisos voltam a seguir esse responsável.

Em **Nova tarefa**, informe o **ID do cliente** com os seis dígitos do ID Dontus. Um ID cadastrado vincula o cliente automaticamente; alterar para um ID sem correspondência remove o vínculo anterior. O protocolo aparece no título e no cabeçalho assim que o card é aberto.

Imagens e vídeos selecionados na criação são enviados com a sessão do usuário e aparecem em **Anexos** ao reabrir a tarefa. Se o envio falhar, os arquivos permanecem selecionados e a ação **Reenviar anexos** conclui o envio para a tarefa já criada. A reprodução de vídeos preserva os intervalos de bytes necessários para avançar e retroceder.

O seletor **Política de SLA** apresenta todos os prazos ativos cadastrados, inclusive aqueles criados no cadastro simplificado de dias úteis. A escolha não depende do vínculo técnico antigo com um setor. Ao aplicar um prazo, a contagem parte da criação da tarefa.

Os cancelamentos exibem o protocolo no card e no cabeçalho dos detalhes, com busca pelo número. A sequência própria começa em `C260001`, `C260002` e assim por diante, com ano e reinício anual pelo horário de Brasília. O servidor gera e preserva o protocolo; edições não o alteram e exclusões não reutilizam números. A migration `CancellationAnnualProtocols` numera solicitações antigas em ordem de criação e continua após protocolos já existentes. O contador de cancelamentos é independente do contador de Chamados.

O cadastro de cancelamentos separa **Vendedor**, **Responsável CS** e **Responsável pela reversão**. O último é obrigatório e assume o card, sem substituir o responsável pelo acompanhamento. Os indicadores detalham os três papéis, com quantidades, resultados, taxa de reversão e MRR por colaborador. Cards antigos preservam o responsável já atribuído.

No cabeçalho compacto do cancelamento, **Criar tarefa** fica ao lado de **Copiar link** e abre o formulário de Tarefas com cliente, ID, telefone e contexto preenchidos, selecionando inicialmente o setor do colaborador autenticado. A tarefa entra na gestão de tarefas com as regras usuais de tipo, prioridade, SLA e aprovador. O protocolo e o link ficam no histórico do cancelamento, e a origem é registrada na evolução da tarefa. A gravação dos dois registros é atômica; repetir a mesma solicitação após uma falha de conexão retorna a tarefa já criada. Anexos podem ser reenviados sem duplicar a tarefa.

Na aba **Campos preenchidos**, junto das demais visões, os indicadores operacionais, de cancelamentos e do BI interno permitem agrupar e cruzar os dados, além de combinar filtros com os períodos e opções de cada página. Prioridade, setor, responsável, situação e política de SLA, utilização, marcações, versões, motivos e demais categorias cadastradas alimentam os recortes disponíveis. Tarefas calculam atraso pelo SLA real e criticidade pela prioridade configurada.

Ao registrar um ganho no CRM comercial, quem realizou a ação recebe confetes caindo continuamente e um alerta inicial. O painel externo recebe os eventos em até três segundos e celebra cada venda durante um minuto, com cliente, ID e vendedor. Vendas simultâneas entram em fila. O CRM e o painel externo mantêm a chuva de confetes animada durante a celebração; a preferência de movimento reduzido usa uma queda mais suave. Use **Ativar som das vendas** no painel externo para liberar o áudio no navegador; os bipes ficam restritos aos primeiros segundos. As simulações visuais usam dados isolados, sem criar vendas no banco de teste.

As seleções operacionais utilizam apenas opções cadastradas e ativas. Opções fixas de exemplo e valores encontrados somente no histórico não são acrescentados às listas. Os registros históricos continuam preservados, e os cadastros administrativos permitem consultar e reativar opções inativas. Reiniciar o sistema não reativa prioridades bloqueadas nem recria cadastros excluídos do RH e etapas excluídas de Tarefas.

Em **Cadastros → Políticas de SLA**, informe um número inteiro de dias úteis no campo **Prazo para conclusão**. O prazo pode ser cadastrado e alterado no mesmo formulário.

Na **Gestão RH → Ficha do colaborador → Gestão de férias**, cada período aquisitivo pendente oferece **Finalizar sem datas**. A ação registra somente o saldo restante para completar os 30 dias, sem preencher início ou fim das férias. Uma observação é opcional. A conclusão exige editar RH, verifica a versão do histórico e registra usuário, horário do servidor e auditoria; um período já concluído não pode ser finalizado novamente.

Em **Diário de Bordo**, coordenadores podem escolher **Meu diário** ou um de seus coordenados no seletor ao lado de **Nova atividade**. A consulta inclui atividades manuais e compromissos sob responsabilidade do colaborador, em modo de leitura. Somente vínculos diretos de coordenação com colaboradores ativos e não bloqueados são disponibilizados; os vínculos são mantidos em **Administração → Colaboradores**.

Em **Tarefas** e **Atendimentos**, escolha um setor na lista suspensa para filtrar os registros, ou selecione **Todos os setores** para a visão consolidada. A logo do menu acompanha o tema claro ou escuro independentemente da cor escolhida para os controles do sistema.

Os setores cadastrados em **Colaboradores → Setores** são os mesmos utilizados em Tarefas. Usuários com acesso total, administração de Tarefas ou consulta de outros setores veem todos os setores ativos, mesmo sem vínculos pessoais. Os demais veem os setores em que possuem vínculo ou coordenação. Em **Nova tarefa**, o campo **Setor responsável** permite selecionar o setor autorizado e carrega seus tipos ativos; a etapa inicial do tipo escolhido aparece logo abaixo.

Em **Tipos de tarefa**, selecione os setores e a etapa inicial ativa. A etapa inicial entra automaticamente nas etapas permitidas. Para tipos compartilhados entre vários setores, a etapa inicial deve ser geral. Na inicialização, referências antigas a etapas desativadas são corrigidas somente quando existe uma primeira etapa cadastrada, compatível e inequívoca; a correção é auditada e preserva os status das tarefas existentes.

Agenda e Tarefas são módulos separados. Em **Tarefas** estão disponíveis:

- Kanban com movimentação por arrastar e soltar e visualização em lista;
- filtros por texto, setor, prioridade, responsável e tarefas do usuário;
- setores, tipos, prioridades, status, políticas de SLA e colaboradores configuráveis;
- responsável filtrado pelo setor e fila compartilhada sem responsável;
- encaminhamento entre setores, participantes, comentários e anexos privados na AWS S3;
- alertas internos de atribuição, comentários, encaminhamento e SLA;
- ações separadas para registrar atualização ao cliente e solicitar contato interno;
- histórico imutável com valores anteriores, posteriores, autor, origem e justificativa.

O envio externo por e-mail, WhatsApp ou SMS permanece desativado até a configuração de um provedor. A ação “Notificar cliente” registra a tentativa e informa que a integração está pendente.

Ao cadastrar um usuário ou colaborador, o sistema gera uma senha temporária e envia diretamente ao e-mail cadastrado o nome, o endereço do sistema, o e-mail de login e a senha. O cadastro só é concluído se o envio for aceito pelo SMTP; em caso de falha, nenhum usuário ou vínculo parcial é salvo e o formulário permite tentar novamente. A senha não é exibida na tela nem retornada pela API. As senhas são armazenadas como hash e não podem ser consultadas.

Em **Administração → Colaboradores → Editar**, a ação **Gerar nova senha e enviar por e-mail** exige permissão administrativa, envia os dados ao e-mail salvo, substitui a senha e encerra as sessões anteriores. Colaboradores inativos precisam ser reativados antes da redefinição. A ação fica registrada na auditoria sem a senha. Se o envio falhar ou não estiver configurado, a senha atual é preservada.

Configure no arquivo `.env` as variáveis `SMTP_HOST`, `SMTP_PORT`, `SMTP_USE_SSL`, `SMTP_USERNAME`, `SMTP_PASSWORD` e `SMTP_FROM`, além de `APP_PUBLIC_URL` com o endereço completo usado pelos colaboradores (por exemplo, `https://gestao.suaempresa.com.br`). Recrie o serviço `api` para aplicar a configuração. O padrão `http://localhost:3000` atende apenas ao acesso local. Credenciais reais devem permanecer somente no `.env` do servidor.

O colaborador pode alterar a própria senha no menu da conta, informando a senha atual e confirmando uma nova senha com ao menos 10 caracteres. A operação retorna **Senha alterada com sucesso.**, preserva a sessão atual e funciona independentemente do SMTP. A autorização é resolvida no PostgreSQL.

## Integrações com o Ambiente Dontus

Na ficha do cliente, abra **Dados ambiente Dontus**, informe o **ID do cliente no Ambiente Dontus** e clique em **Vincular e consultar**. A API é percorrida por completo até encontrar o campo `ID` exatamente igual ao informado, relacionando esse cadastro ao campo `Ident` do sisteminha. Os dois identificadores ficam visíveis na ficha. O vínculo é salvo no PostgreSQL e a aba consulta os dados atuais ao ser aberta. **Atualizar consulta** realiza uma nova leitura. O campo `Ident` da API corresponde à identificação do sisteminha; o campo `ID` é o identificador do registro no Ambiente Dontus. Na ficha, novas consultas usam o `ID` do Ambiente salvo no vínculo; no Acesso, a busca usa a identificação `Ident` do sisteminha. O filtro `busca` da API não pesquisa o campo `ID`, por isso a ficha utiliza a listagem geral paginada.

Os campos disponíveis na API são apresentados em Cadastro e identificação, Endereço e Demais informações do ambiente, incluindo campos adicionais, estruturas e valores não informados. O cadastro local é preservado. Uma identificação pode ser vinculada a apenas um cliente. Consultar exige visualizar Clientes; vincular exige também editar Clientes.

Em **Acesso**, informe a identificação do cliente e clique em **Pesquisar**. A lista apresenta nome, usuário, e-mail, tipo **Supervisor / Comum** e status. A lista exibe **10 usuários por página**, com botões Anterior e Próxima. A busca por nome, usuário, e-mail ou ID e o filtro de tipo são aplicados a todos os usuários retornados, antes da paginação; mudar os filtros retorna à primeira página. O botão de casinha **Acessar** consulta novamente a permissão/status do usuário no Dontus e abre o endereço retornado em uma nova aba. Usuários inativos e links não autorizados permanecem sem acesso. O navegador precisa permitir novas abas para o sistema.

Configure `DONTUS_CLIENTS_TOKEN` e `DONTUS_USERS_TOKEN` somente no `.env` do servidor. O Compose encaminha essas variáveis exclusivamente à API C#. Os endereços padrão são `https://ambiente.dontus.com.br/api/APICliente/GetAllClientes` (GET com `skip`, `take`, `busca` e cabeçalho `Token`) e `https://sistema.dontus.com.br/api/Ambiente/listarUsuarios` (POST com `identificacao`, `schema` e token). Para outro servidor Dontus, ajuste `DONTUS_USERS_BASE_URL` e configure explicitamente `DontusIntegration:AllowedLoginHosts` na API com os hosts de login autorizados; o padrão permite `sistema.dontus.com.br`. Redirecionamentos HTTP nas chamadas externas são recusados.

Todas as rotas exigem autenticação e as permissões locais de Clientes ou Acesso, conforme a operação. Vínculos, consultas de usuários e abertura de acesso são auditados sem senhas, tokens ou URLs de login. A lista enviada à tela não contém senhas ou links de entrada; o link é obtido apenas ao clicar em Acessar. As credenciais de integração nunca são enviadas ao navegador.

## CRM e lembretes de contato

Os seletores de vendedor e responsável do CRM utilizam somente colaboradores ativos, não bloqueados e vinculados ao setor ativo **Comercial**, inclusive por vínculo adicional. A lista também está disponível para operadores sem acesso à Administração. Responsáveis antigos permanecem no histórico dos cards; eles não são oferecidos para novas atribuições quando deixam de pertencer ao Comercial.

Valores monetários exibem sempre duas casas decimais: `R$ 129,90` permanece `R$ 129,90`. Os valores unitários podem ser editados ao cadastrar e editar os produtos do lead e da venda direta. Os campos aceitam vírgula ou ponto decimal, inclusive `R$ 1.234,56`; totais e descontos são calculados mantendo os centavos.

Os cards do CRM comercial e de retenção mostram os dias sem interação desde o cadastro ou o último comentário/follow-up de contato. Movimentações de etapa e alterações gerais não reiniciam a contagem. Etapas finais de ganho ou perda e status finalizados mostram zero e interrompem a contagem. Cada card com lembrete pendente exibe um sino; o indicador desaparece após a confirmação ou exclusão do lembrete.

No filtro **Lembretes** do CRM, escolha **Lembretes para hoje**, **Com lembrete agendado** ou **Sem lembrete agendado**. A tela **Lembretes** também possui o filtro de período para hoje. As datas seguem Brasília e respeitam o horário atualizado de lembretes adiados.

## Comissões e indicações: confirmação por competência

Em **Comissões → Configurar comissões → Comercial**, selecione o colaborador e
configure as faixas do total mensal vendido. O exemplo inicial usa 35% abaixo de
R$ 3.000,00, 40% de R$ 3.000,00 até R$ 4.499,99 e 50% a partir de R$ 4.500,00.
O percentual da faixa incide sobre o total inteiro, mantendo a decisão por cliente.
Os totais consideram os cards ganhos do CRM Comercial pela data do ganho em Brasília,
inclusive etapas configuradas com a marca Ganho. Retenção, qualificação e venda direta
mantêm seus fluxos próprios. Filtros da lista não alteram o total usado na faixa.
As diferenças de arredondamento são distribuídas entre os lançamentos para fechar
o percentual do total. Alterações que mudem os valores exigem revisão da aprovação
antes de gerar ou assinar uma confirmação; documentos já assinados são preservados.
A migration `CommercialCommissionWinDates` fixa a data dos ganhos antigos sem esse
campo, usando os registros de ganho e movimentação disponíveis e, na ausência deles,
a data comercial ou a última atualização anterior à migration.

Em **LIA**, configure um único percentual individual sobre o valor de cada cliente.
Por exemplo, R$ 500,00 a 50% gera R$ 250,00. Clientes aparecem desde o onboarding;
o registro, a aprovação e os novos documentos de assinatura exibem Configuração Inicial,
Testes do Cliente, Liberação e o status atual, incluindo Acompanhamento e Concluído.
Regras antigas e decisões históricas continuam legíveis. Para novos cálculos,
reconfigure regras comerciais antigas como faixas e regras fixas da LIA como
percentual; valores fixos antigos não são convertidos automaticamente em percentuais.

Na lista de Comissões, aprove ou reprove cada cliente e informe o motivo. Clique no nome do cliente para consultar dados gerais, utilização e datas de kick off, treinamento e alinhamento único. As regras e os valores são calculados novamente na API ao registrar a decisão; reprovações têm valor a pagar igual a zero.

O filtro **Mês/ano da indicação** fica disponível em **Indicações → Acompanhamento**
e **Conferência** e considera a data da indicação. Nas abas de decisões, considera
a data da decisão. Limpe esse campo para consultar todos os meses; a consulta não
é limitada pelo mês do quadro geral. Em **Comissões**, **Mês/ano (competência)**
seleciona o período em Comercial, Sucesso do Cliente e LIA.

Em CS, abaixo de 50% de score a comissão é zero; de 50% a menos de 75%, de 75% até 100% (inclusive) e acima de 100% há percentuais editáveis por colaborador, inicialmente 5%, 10% e 15%. Scores de 200% ou mais continuam na última faixa. Configurações antigas mantêm seus três percentuais nas três faixas remuneradas. O valor base usa o lançamento ou a venda vinculada, os produtos contratados e, quando ausentes, a mensalidade do cliente. A supervisão pode revisar a base na aprovação; uma comissão percentual positiva exige valor base informado. PDFs já assinados permanecem preservados; novas assinaturas usam o layout atualizado.

Depois de decidir todos os resultados filtrados, **Enviar confirmação** gera um link por responsável e competência. Em Indicações, a aba **Todas as decisões** reúne aprovadas e reprovadas do mês; busca, responsável, decisão e lembretes são respeitados na geração. O relatório preserva clientes, filtros, score, valores, regras, cálculos e motivos apresentados na geração.

O documento exige login com uma sessão válida, inclusive em ambiente com bypass de desenvolvimento. Somente o usuário vinculado como responsável e a supervisão com permissão de aprovar ou administrar o módulo podem consultar o conteúdo e o PDF. Somente o responsável pode assinar. Vínculos são verificados por ID de usuário ou e-mail, nunca pelo nome exibido.

Para assinar, o responsável marca **Concordo**, desenha sua rubrica no quadro e escolhe **Concordar e confirmar valor**. A API registra o ID, nome e e-mail do usuário autenticado, o horário do servidor, a rubrica, User-Agent, idioma, plataforma, fuso horário e dimensões da tela. O PDF é produzido na confirmação, preservado no banco e disponibilizado em **Baixar PDF assinado**, tanto no documento quanto no histórico de **Confirmações** da competência. O arquivo inclui os clientes, cálculos, decisões, motivos e os dados da assinatura. Confirmações anteriores à exigência de rubrica são identificadas como tal, sem inventar dados de assinatura.

Supervisores podem usar **Adicionar valor manual** para informar cliente, identificação, produto, valor do cliente, comissão e justificativa. O lançamento fica pendente de aprovação ou reprovação e participa do relatório e da assinatura da competência como os demais.

## Formulários do acompanhamento LIA

Entre **Liberação e Ativação CRC** e **Concluídos**, a aba **Acompanhamento Final**
mantém o cliente em observação por três dias de calendário de Brasília. Depois desse
prazo, o responsável pode concluir o card. O servidor impede saltar essa etapa ou
alterar retroativamente o início da observação. Apenas coordenadores com permissão
de aprovar ou administrar a LIA podem excluir cards com formulário respondido;
cards com apenas links pendentes seguem a permissão de edição. A exclusão autorizada
remove os formulários vinculados na mesma transação.

Em **Configurações da LIA → Formulários do cliente**, crie modelos com perguntas obrigatórias ou opcionais de texto curto, texto longo, seleção, e-mail, data e número. A manutenção exige a permissão de administrar a LIA.

No detalhe do cliente, use **Gerar link de formulário**, escolha um modelo ativo e copie o link. O cliente preenche a página pública sem login. Cada envio registra a data e hora no servidor e aceita uma única resposta. Links já gerados preservam as perguntas originais mesmo após a edição do modelo.

O card indica se os formulários foram respondidos; **Ver respostas** abre uma nova página autenticada com todos os formulários desse acompanhamento e seus horários em Brasília. A lista atualiza ao voltar à janela, a cada 30 segundos ou pelo botão de atualização. Gerar links exige editar a LIA; consultar respostas exige visualizar a LIA. Tokens são aleatórios e armazenados com hash e uma cópia protegida pela chave persistente de Data Protection. As tabelas são criadas pela migration LiaClientForms.

## Atendimento omnichannel

Nos campos de responsável e nos filtros de pessoas, digite parte do nome e escolha o resultado. A busca desconsidera acentos e mantém as opções permitidas para o setor e o usuário. Campos de participantes continuam aceitando várias pessoas.

No **Chat Dontus**, os botões **Editar mensagem** e **Excluir mensagem** ficam nas próprias mensagens. A edição preserva a data original e registra a alteração no servidor; a mensagem mostra o indicador **editada**. A exclusão pede confirmação e substitui o conteúdo por **Mensagem excluída** para os participantes. O servidor impede que outra pessoa altere ou exclua a mensagem, inclusive com acesso administrativo. Arquivos de mensagens excluídas deixam de ficar disponíveis.

No **Chat interno**, enviar por Enter ou pelo botão mantém o cursor no campo e permite preparar a próxima mensagem durante o envio. Clicar em outro campo muda o foco normalmente, sem o chat recuperá-lo ao terminar. Rascunhos ficam separados por conversa; em caso de falha, o texto não enviado é preservado junto ao que foi digitado durante a espera. A janela **Avisar cliente**, nas tarefas, apresenta protocolo, cliente e responsável, com orientação em um campo maior e indicação de que o aviso é interno.

No **Chat interno**, cole imagens com **Ctrl+V** no campo de mensagem. As imagens aparecem em uma prévia, podem ser removidas e são enviadas ao clicar em **Enviar mensagem**, com ou sem texto. Cada conversa mantém suas próprias imagens pendentes; uma falha de envio permite tentar novamente. Colar texto continua funcionando normalmente. O limite é de dez imagens por envio, sem limite de tamanho por arquivo imposto pelo sistema.

O envio de anexos no Chat interno aceita até dez arquivos, incluindo vídeos, sem limite de tamanho por arquivo imposto pelo sistema. Seleções maiores são distribuídas automaticamente em lotes; um arquivo grande pode ocupar um lote completo. O servidor web encaminha o conteúdo por streaming e a API grava os dados sem carregar o arquivo inteiro na memória. Em caso de falha entre lotes, os arquivos já enviados aparecem na conversa e somente as imagens pendentes permanecem na prévia.

A tela **Atendimento** inclui caixa de entrada em três colunas, pesquisa e filtros,
histórico de mensagens e transferências, notas internas, atribuição, etiquetas,
respostas rápidas, anexos privados, indicadores e telas de configuração separadas
para filas, canais, números WhatsApp, etiquetas e respostas rápidas.

Cada número WhatsApp oficial pertence exclusivamente a um setor. O canal, a fila
e o atendente precisam pertencer ao mesmo setor. Em uma transferência de conversa
WhatsApp, a API exige outro canal WhatsApp com número oficial ativo no destino.

Para integrar a Meta em **Coexistência** (WhatsApp Business App + Cloud API no
mesmo número):

1. use um app Meta aprovado como Tech Provider ou Solution Partner, com Embedded
   Signup e acesso avançado às permissões do WhatsApp;
2. no painel da Meta, assine os campos `messages`, `history`,
   `smb_app_state_sync`, `smb_message_echoes` e `account_update`;
3. configure o webhook
   `https://SEU_DOMINIO/api/integrations/whatsapp/webhook`;
4. crie um canal do tipo **WhatsApp** no setor;
5. em **Configurações > WhatsApp**, escolha **Coexistência · App + API** e informe
   App ID, Configuration ID do Embedded Signup, Business Manager ID, Verify Token
   e App Secret;
6. salve o cadastro e clique em **Conectar com Facebook**. Conclua também a
   confirmação exibida no WhatsApp Business do celular.

O sistema troca o código do Embedded Signup somente no backend, valida
`is_on_biz_app` e `platform_type`, assina a WABA e solicita imediatamente a
sincronização de contatos e do histórico. Não execute `/{phone-number-id}/register`
para um número em coexistência, pois ele já está registrado. O modo **Somente
Cloud API** continua disponível para números sem WhatsApp Business App.

Tokens e segredos são criptografados no banco. As chaves de proteção persistem no
volume Docker `dontus_chat_keys`. O webhook valida o token da assinatura inicial,
a assinatura HMAC `X-Hub-Signature-256` e a idempotência pelo ID da mensagem.
Mensagens enviadas no celular chegam como `smb_message_echoes` e aparecem na
mesma conversa da central; o histórico autorizado é importado sem gerar itens
não lidos.

Para acompanhar ou encerrar:

```powershell
docker compose logs --follow
docker compose down
```

Os dados permanecem no volume `dontus_postgres_data`. Para apagar também a base local, execute conscientemente `docker compose down --volumes`.

## Estrutura

```text
app/                                      interface e proxy da API
backend/src/Dontus.Operations.Api/        endpoints, autenticação e saúde
backend/src/Dontus.Operations.Application/contratos e casos de uso
backend/src/Dontus.Operations.Domain/     entidades e regras de workflow
backend/src/Dontus.Operations.Infrastructure/PostgreSQL, EF Core e auditoria
backend/tests/                            testes automatizados C#
docs/                                     arquitetura, segurança e operação
```

## Desenvolvimento sem containers

Com PostgreSQL disponível localmente:

```powershell
dotnet test backend/Dontus.Operations.slnx
dotnet run --project backend/src/Dontus.Operations.Api
npm install
npm run dev
```

O frontend usa `API_INTERNAL_URL` (padrão `http://localhost:8080`) para encaminhar as requisições à API C#.

A geração e os testes dos PDFs assinados usam `DejaVuSans.ttf` e `DejaVuSans-Bold.ttf`. A imagem Docker da API instala essas fontes. Fora dela, instale as fontes DejaVu em `/usr/share/fonts/truetype/dejavu` ou defina `DONTUS_PDF_FONT_DIR` com a pasta que contém os dois arquivos.

## Experiência e navegação

A navegação oferece **Ctrl+K** (ou **⌘K** no macOS) para localizar ferramentas, favoritos e acessos recentes. O atalho **/** posiciona o cursor na busca de clientes, colaboradores, IDs e protocolos. A busca desconsidera acentos. Favoritos ficam salvos por usuário neste navegador e respeitam as permissões disponíveis na sessão.

O caminho da tela e a navegação rápida ficam na mesma barra da pesquisa, com botões de voltar e avançar nas telas maiores. Em notebooks menores e celulares, o botão ao lado da busca abre o menu sobre o conteúdo, sem reduzir a área de trabalho. Módulos e subáreas mantêm seus endereços ao recarregar e ao percorrer o histórico. **Foco** amplia a área operacional ocultando o menu lateral e permanece ativo ao abrir o Chat interno ou trocar de ferramenta; **Esc** restaura a navegação. Nos formulários compartilhados, **Tab** permanece dentro da janela e **Esc** fecha o formulário, retornando o foco ao controle que o abriu.

O **Chat interno** ocupa a altura disponível, com rolagem nas mensagens e campo de envio sempre visível. No celular, selecione uma conversa para abri-la em toda a largura; a seta **Voltar às conversas** retorna à lista. A navegação entre a lista e a conversa preserva o texto ainda não enviado.

A interface compartilha a escala visual documentada em `design-system/dontus/MASTER.md`, com tipografia legível, foco visível, campos consistentes e superfícies próprias para os temas claro e escuro. A skill local **UI/UX Pro Max** foi instalada em `C:/Users/elixa/.codex/skills/ui-ux-pro-max` e orienta os próximos ajustes de interface.

Em **Acesso de suporte**, o motivo permite pesquisar pelo nome e pelo setor, desconsiderando acentos. Em **Histórico de acesso → Indicadores**, os filtros do histórico são preservados e os gráficos consideram todos os registros filtrados, independentemente da paginação. O painel mostra evolução, responsáveis, motivos, clientes, dias da semana e horários de Brasília, com tabelas de valores acessíveis. Sem registros, apresenta o estado vazio.

Metas usam quantidades inteiras para vendas e indicações, reais para valor de vendas e porcentagem para score. Os cards compartilham a apresentação com o painel externo. Links HTTP(S) nas mensagens dos chats abrem em nova guia.

Anexos de sugestões mantêm a sessão no proxy e aceitam até 10 arquivos, sem limite de tamanho por arquivo imposto pelo sistema. Quando o armazenamento externo está indisponível, o conteúdo é persistido de forma privada no PostgreSQL para arquivos pequenos e no volume de arquivos para anexos maiores, sem entrar na carga dos cards. Downloads exigem autenticação e suportam intervalos para reprodução de vídeo. Reenvios preservam apenas os anexos pendentes, sem criar outra sugestão.

Nos detalhes de **Sugestões**, status, prioridade, cliente e responsável ficam em
uma única linha, acima da descrição. Em telas pequenas, essa linha permite rolagem
horizontal. O título e os botões do cabeçalho também permanecem em uma linha;
**Editar sugestão** e **Excluir sugestão** ficam abaixo dos comentários.
Editar os dados, mudar status, arrastar entre etapas, excluir sugestões e remover
anexos exige a marcação **Coordenador** no colaborador e a permissão de edição do
módulo, com validação no servidor. O responsável e as permissões administrativas
não substituem essa marcação. A criação, os anexos enviados pelo próprio criador
e os comentários continuam seguindo suas permissões de contribuição.

O indicador de atualização mostra o horário de Brasília da última leitura bem-sucedida da API. Quando uma atualização em segundo plano falha, a interface identifica os dados como pendentes de atualização, mantendo a última leitura disponível. O painel da Fila de espera considera os encaminhamentos operacionais em espera.

## Controles essenciais

- máquinas de estado validadas na API;
- confirmação explícita em ações sensíveis;
- prevenção de autoaprovação;
- usuários e grupos com autorização por tela;
- bloqueio de usuários desconhecidos ou inativos;
- conflito de agenda bloqueado no servidor;
- concorrência otimista por versão;
- histórico e auditoria gravados com a mutação;
- decisões V-001 a V-020 registradas com comportamento seguro;
- dados demonstrativos somente por carga explícita.

### Triagem e aplicativo instalável

Novos chamados recebem a classificação da IA diretamente no kanban e um acompanhamento vinculado ao setor: Desenvolvimento, Tarefa e Sugestão para Suporte; Reclamação e Elogio para Sucesso do Cliente; Cancelamento e Nova contratação para Comercial. O filtro por setor está disponível nas duas telas. Chamados anteriores são conciliados uma única vez na inicialização, preservando acompanhamentos existentes.

No acompanhamento, usuários com permissão podem criar tarefas, demandas de desenvolvimento, sugestões, cancelamentos, leads comerciais ou acompanhamentos de retenção. O encaminhamento registra destino, data, horário e autor, com proteção contra criação duplicada.

O botão Instalar prepara a instalação como aplicativo pelo Chrome/Edge em HTTPS ou localhost. As notificações do computador podem ser ativadas pelo usuário; o contador acompanha as notificações pendentes no ícone do aplicativo instalado, além do título e favicon em vermelho. A aparência da barra de tarefas depende do sistema operacional. O aplicativo deve permanecer aberto, inclusive minimizado, para receber novas notificações; envio push com o aplicativo completamente fechado não faz parte desta integração. O service worker armazena somente a página pública de indisponibilidade e não mantém dados autenticados em cache.

### Interações, presença e avisos por setor

Comentários usam Enter para enviar e Shift+Enter para inserir uma nova linha. A edição e a exclusão de mensagens ficam junto ao horário, com controles compactos. O chat mostra presença online/offline com pontos verde/vermelho e destaca a supervisão em dourado. A presença acompanha conexões autenticadas, considera múltiplas abas e expira conexões perdidas sem usar a data do último login como status online.

Campos de comentário oferecem **Negrito** para o trecho selecionado, também por Ctrl+B ou ⌘B. A marcação `**texto**` é exibida em negrito, com espaços, tabulações e quebras de linha preservados, inclusive nas interações de redes e nos comentários com anexos. O texto é renderizado de forma segura, sem interpretar HTML. Tarefas mantêm o card e o painel lateral conforme `design-system/dontus/pages/tasks.md`.

Lembretes de qualquer funcionalidade usam uma lista própria de colaboradores ativos, incluindo o usuário e seus setores, sem depender do painel administrativo. A contagem e os avisos da fila consideram apenas contatos pendentes do setor do destinatário, compartilhados ou atribuídos a ele. Novas chegadas recebem aviso visual e um alerta sonoro específico; o áudio é liberado na primeira interação no navegador. Alterações simples de cards e comentários retornam as projeções pertinentes, preservando os módulos que não foram alterados.

### Movimentação e digitação

O responsável pode mover sua tarefa entre Pendente e Em progresso (ou Em andamento)
quando a etapa está ativa, permite movimentação e pertence ao setor da tarefa,
mesmo se o tipo tiver vínculos antigos de etapas. Para aprovação, use **Enviar para
aprovação** dentro do card; o arraste e o seletor de status não enviam à aprovação.
A conclusão e a retomada de tarefas em aprovação ficam com a coordenação dos
setores envolvidos ou com a administração com gestão de tarefas.

A digitação do chat preserva os rascunhos sem renderizar o histórico por caractere.
Regras de espaçamento evitam invalidar o estilo do quadro inteiro a cada tecla.
Os campos também deixam de acionar uma regra global de estilo baseada no nome dos
inputs. Seletores de clientes reutilizam suas opções, a busca global atualiza
somente sua área e os comentários de tarefas mantêm a digitação separada dos
detalhes e históricos. Valores, validação e envio por Enter continuam imediatos.
Nos atendimentos, a lista completa de clientes é carregada no seletor ao receber
foco e recolhida ao sair; os textos são lidos diretamente do formulário no envio,
inclusive ao pressionar Enter sem sair do campo.

### Validação e cadastro do Acompanhamento LIA

O mesmo ID de cliente pode aparecer em vários acompanhamentos LIA independentes,
inclusive na inserção manual, na importação de concluídos e em encaminhamentos de
cards comerciais distintos.

Clientes encaminhados pelo Comercial entram em **1. Validação**, com responsável
**Fila compartilhada**, inclusive quando já existe um Kick off agendado. Gere o
link do formulário e envie ao cliente; em seguida, clique em **Conferir dados**.
A conferência fica registrada com data e autor antes de liberar a seleção do
responsável e o botão **Direcionar para o responsável**. É preciso gerar o link;
a resposta do formulário não é obrigatória para essa conferência.

O botão de alterar responsável abre a seleção de colaboradores. **Editar** abre
um modal central com nome, responsável, WhatsApp, plano e origem. Somente o
responsável atual pode editar esses dados, mesmo que outro usuário tenha
permissão de gestão; a validação inicial da fila continua disponível à equipe
com permissão de edição da LIA. As regras também são verificadas pelo servidor.

### Digitação, áudios e avisos da fila

Os áudios do chat exibem a foto do remetente junto ao player, inclusive os enviados
pelo próprio usuário. O menu de envio oferece 102 emojis. O indicador de digitação
exibe a foto e três pontos animados somente para participantes da conversa. Os
pulsos são limitados, expiram após a pausa e trafegam pela conexão em tempo real
sem texto digitado, gravação de mensagens ou recarga do chat e das operações.

Novas chegadas à fila notificam o responsável definido; sem responsável, notificam
os membros do setor. O aviso central fica por 30 segundos, sem confetes, sem
capturar foco e com cliques passando para as ferramentas por trás (exceto o botão
para dispensar o próprio aviso). Chegadas simultâneas são exibidas em sequência.
O botão de Retomar ou Aprovar e concluir nas tarefas fica verde no cabeçalho.
