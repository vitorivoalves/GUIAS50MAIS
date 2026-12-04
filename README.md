# Área do comprador GUIAS50MAIS (Cloudflare)

Entrega dos produtos com link individual por compra, válido por 30 dias (ajustável). Os arquivos ficam num bucket privado do R2 e só saem pelo link gerado no painel.

- `src/index.js`: o Worker inteiro (página do comprador, download, painel e API).
- `wrangler.toml`: nomes do bucket e do KV, para quem preferir publicar pela linha de comando.
- Os arquivos dos produtos NÃO ficam neste repositório.

## Endereços depois de publicado

- Painel: `https://guias50mais.<seu-subdominio>.workers.dev/admin`
- Link do comprador: `https://guias50mais.<seu-subdominio>.workers.dev/d/<token>`

## Montagem pelo painel do Cloudflare (sem instalar nada)

1. Crie a conta gratuita em dash.cloudflare.com.
2. **R2**: em Armazenamento e bancos de dados > R2, ative o R2 (pode pedir um cartão; o plano gratuito cobre este uso) e crie o bucket `guias50mais-arquivos`. Envie os 9 arquivos do pacote, sem pastas e com os nomes exatamente como estão.
3. **KV**: em Armazenamento e bancos de dados > Workers KV, crie o namespace `guias50mais-links`.
4. **Worker**: em Computação > Workers e Pages, clique em Criar > Começar com Hello World, dê o nome `guias50mais` e publique. Depois clique em Editar código, apague o conteúdo, cole todo o `src/index.js` e clique em Publicar.
5. **Ligações** (Configurações > Vinculações do Worker):
   - R2: nome da variável `ARQUIVOS`, bucket `guias50mais-arquivos`.
   - KV: nome da variável `LINKS`, namespace `guias50mais-links`.
6. **Chave do painel** (Configurações > Variáveis e segredos): adicione um Segredo chamado `ADMIN_KEY` com uma senha longa (20 caracteres ou mais). Guarde num gerenciador de senhas.
7. Abra `/admin`, entre com a chave e gere um link de teste. Abra o link no celular e baixe os 3 arquivos.

## Uso a cada venda

1. No painel, escolha o produto, cole o número do pedido e clique em Gerar link.
2. Copie a mensagem pronta e envie no chat do pedido, com os PDFs anexados.
3. Para cortar o acesso antes do prazo, clique em Cancelar na lista de links ativos.

## Limites do plano gratuito

R2: 10 GB por mês de armazenamento e saída de dados sem custo. Workers: 100 mil requisições por dia. KV: 1.000 gravações por dia (uma por link gerado).
Fontes: https://developers.cloudflare.com/r2/pricing/ e https://developers.cloudflare.com/workers/platform/pricing/

## Trocar ou incluir produto

Edite o objeto `PRODUTOS` no início de `src/index.js`, envie o arquivo novo ao bucket com o mesmo nome do campo `r2` e publique o Worker de novo.
