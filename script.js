let db = JSON.parse(localStorage.getItem('trizon_db')) || {
    usuarios: [{user: 'admin', pass: '123', role: 'admin'}],
    produtos: [],
    pedidos: []
};

let currentUser = null;
let carrinho = [];
let carrinhoDespacho = [];

function saveDB() { localStorage.setItem('trizon_db', JSON.stringify(db)); }

function auth() {
    const user = document.getElementById('user-input').value;
    const pass = document.getElementById('pass-input').value;
    const found = db.usuarios.find(u => u.user === user && u.pass === pass);
    if (found) {
        currentUser = found;
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-system').classList.remove('hidden');
        document.getElementById('welcome-msg').innerText = `Usuário: ${found.user} | ${found.role.toUpperCase()}`;
        if (found.role !== 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
        } else {
            document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
        }
        showSection('section-pedidos');
    } else { alert("Acesso Negado!"); }
}

function logout() { location.reload(); }

function showSection(id) {
    document.querySelectorAll('.content-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
    if(id === 'section-estoque') renderEstoque();
    if(id === 'section-dash') renderDashboard();
    if(id === 'section-confirmacao') renderConfirmacao();
    if(id === 'section-admin') renderUsuarios();
}

// --- FUNÇÕES DE DESPACHO ---
function buscarProdutoDespacho() {
    const busca = document.getElementById('desp-busca').value.toLowerCase();
    const res = document.getElementById('desp-resultados');
    res.innerHTML = '';
    if(busca.length < 1) return;
    db.produtos.filter(p => p.nome.toLowerCase().includes(busca) || p.id.toString().includes(busca)).forEach(p => {
        const btn = document.createElement('button');
        btn.innerText = `[${p.id}] ${p.nome} - R$ ${p.preco}`;
        btn.onclick = () => { 
            carrinhoDespacho.push({...p, qtd: 1}); 
            res.innerHTML = ''; 
            document.getElementById('desp-busca').value = ''; 
            renderDespacho(); 
        };
        res.appendChild(btn);
    });
}

function renderDespacho() {
    const lista = document.getElementById('lista-despacho');
    lista.innerHTML = ''; let total = 0;
    carrinhoDespacho.forEach((i, idx) => {
        let sub = i.preco * i.qtd; total += sub;
        lista.innerHTML += `<tr>
            <td>${i.id}</td><td>${i.nome}</td>
            <td><input type="number" value="${i.qtd}" onchange="carrinhoDespacho[${idx}].qtd=parseFloat(this.value);renderDespacho()" style="width:50px"></td>
            <td><input type="number" value="${i.preco}" onchange="carrinhoDespacho[${idx}].preco=parseFloat(this.value);renderDespacho()" style="width:80px"></td>
            <td>${sub.toFixed(2)}</td>
            <td class="no-print"><button onclick="carrinhoDespacho.splice(${idx},1);renderDespacho()" class="classic-btn">X</button></td>
        </tr>`;
    });
    document.getElementById('total-despacho').innerText = `Total: R$ ${total.toFixed(2)}`;
}

function imprimirDespacho() {
    const cli = document.getElementById('desp-cliente').value.toUpperCase() || "NÃO INFORMADO";
    document.getElementById('dados-cliente-pdf').innerHTML = `<strong>CLIENTE/EMPRESA:</strong> ${cli}<br><strong>DATA:</strong> ${new Date().toLocaleDateString()}`;
    window.print();
}

function limparDespacho() { carrinhoDespacho = []; renderDespacho(); document.getElementById('desp-cliente').value = ''; }

// --- DASHBOARD (FATURAMENTO DIÁRIO E DETALHES) ---
function renderDashboard() {
    const hoje = new Date().toLocaleDateString();
    const totalDia = db.pedidos
        .filter(p => p.status === 'Confirmado' && new Date(p.data).toLocaleDateString() === hoje)
        .reduce((acc, p) => acc + p.total, 0);
    
    document.getElementById('dash-valor').innerText = `R$ ${totalDia.toFixed(2)}`;
    
    const body = document.getElementById('body-historico');
    body.innerHTML = '';
    db.pedidos.slice().reverse().forEach(p => {
        body.innerHTML += `<tr onclick="verDetalhesPedido(${p.id})">
            <td>${p.id}</td><td>${p.cliente}</td><td>${p.vendedor}</td><td>R$ ${p.total.toFixed(2)}</td><td>${p.status}</td>
        </tr>`;
    });
}

function verDetalhesPedido(id) {
    const p = db.pedidos.find(ped => ped.id === id);
    if(!p) return;
    const div = document.getElementById('detalhes-pedido-dash');
    const corpo = document.getElementById('detalhe-corpo');
    document.getElementById('detalhe-titulo').innerText = `Pedido #${p.id} - Itens Comprados`;
    
    let itensHTML = `<table class="classic-table"><thead><tr><th>SKU</th><th>Produto</th><th>Unit.</th><th>Qtd</th><th>Subtotal</th></tr></thead><tbody>`;
    p.itens.forEach(i => {
        itensHTML += `<tr><td>${i.id}</td><td>${i.nome}</td><td>R$ ${i.preco.toFixed(2)}</td><td>${i.qtd}</td><td>R$ ${(i.preco * i.qtd).toFixed(2)}</td></tr>`;
    });
    itensHTML += `</tbody></table>`;
    
    corpo.innerHTML = `
        ${itensHTML}
        <div style="margin-top:10px; font-weight:bold; text-align:right;">
            Desconto: ${p.descontoAplicado}% <br>
            Total Pago: R$ ${p.total.toFixed(2)} <br><br>
            <button onclick="editarPedidoHistorico(${p.id})" class="classic-btn">✏️ Editar / Devolver Estoque</button>
            <button onclick="document.getElementById('detalhes-pedido-dash').classList.add('hidden')" class="classic-btn">Fechar</button>
        </div>`;
    div.classList.remove('hidden');
}

function editarPedidoHistorico(id) {
    if(!confirm("Ao editar, o pedido será excluído e voltará para o formulário de vendas. O estoque será devolvido. Continuar?")) return;
    const p = db.pedidos.find(ped => ped.id === id);
    if(p.status === 'Confirmado') {
        p.itens.forEach(item => {
            const prod = db.produtos.find(prod => prod.id == item.id);
            if(prod) prod.qtd += item.qtd;
        });
    }
    document.getElementById('p-cliente').value = p.cliente;
    document.getElementById('p-desconto').value = p.descontoAplicado;
    carrinho = [...p.itens];
    db.pedidos = db.pedidos.filter(ped => ped.id !== id);
    saveDB(); showSection('section-pedidos'); renderCarrinho();
}

// --- ESTOQUE ---
function adicionarProduto() {
    const idEdit = document.getElementById('edit-id').value;
    const skuManual = document.getElementById('est-sku').value.trim();
    const nome = document.getElementById('est-nome').value.toUpperCase();
    const preco = parseFloat(document.getElementById('est-preco').value);
    const atacado = parseFloat(document.getElementById('est-atacado').value) || 0;
    const qtd = parseInt(document.getElementById('est-qtd').value);
    if(!nome || isNaN(preco)) return alert("Preencha os dados!");

    if (idEdit) {
        const index = db.produtos.findIndex(p => p.id == idEdit);
        db.produtos[index] = { ...db.produtos[index], id: skuManual || db.produtos[index].id, nome, preco, atacado, qtd };
    } else {
        const novoId = skuManual || Math.floor(1000 + Math.random() * 9000).toString();
        db.produtos.push({ id: novoId, nome, preco, atacado, qtd });
    }
    saveDB(); limparFormEstoque(); renderEstoque();
}

function renderEstoque() {
    const busca = document.getElementById('busca-estoque').value.toLowerCase();
    const body = document.getElementById('body-estoque');
    body.innerHTML = '';
    let tQtd = 0, tVal = 0;
    db.produtos.filter(p => p.nome.toLowerCase().includes(busca) || p.id.toString().includes(busca)).forEach(p => {
        tQtd += p.qtd; tVal += (p.preco * p.qtd);
        body.innerHTML += `<tr>
            <td>${p.id}</td><td>${p.nome}</td><td>${p.preco.toFixed(2)}</td><td>${p.atacado.toFixed(2)}</td><td>${p.qtd}</td>
            <td class="${currentUser.role === 'admin' ? '' : 'hidden'}">
                <button onclick="prepararEdicao('${p.id}')" class="classic-btn">✏️</button>
                <button onclick="removerProduto('${p.id}')" class="classic-btn">🗑️</button>
            </td>
        </tr>`;
    });
    document.getElementById('total-itens-estoque').innerText = tQtd;
    document.getElementById('valor-total-estoque').innerText = `R$ ${tVal.toFixed(2)}`;
}

function prepararEdicao(id) {
    const p = db.produtos.find(x => x.id == id);
    document.getElementById('edit-id').value = p.id;
    document.getElementById('est-sku').value = p.id;
    document.getElementById('est-nome').value = p.nome;
    document.getElementById('est-preco').value = p.preco;
    document.getElementById('est-atacado').value = p.atacado;
    document.getElementById('est-qtd').value = p.qtd;
    document.getElementById('titulo-form-estoque').innerText = "Editando: " + p.nome;
    document.getElementById('btn-cancelar-edit').classList.remove('hidden');
}

function limparFormEstoque() {
    document.getElementById('edit-id').value = '';
    document.getElementById('est-sku').value = '';
    document.getElementById('est-nome').value = '';
    document.getElementById('est-preco').value = '';
    document.getElementById('est-atacado').value = '';
    document.getElementById('est-qtd').value = '';
    document.getElementById('btn-cancelar-edit').classList.add('hidden');
}

function removerProduto(id) {
    if(confirm("Excluir item?")) { db.produtos = db.produtos.filter(p => p.id != id); saveDB(); renderEstoque(); }
}

// --- VENDAS ---
function buscarProdutoPedido() {
    const busca = document.getElementById('p-busca').value.toLowerCase();
    const res = document.getElementById('busca-resultados');
    res.innerHTML = '';
    if(busca.length < 1) return;
    db.produtos.filter(p => p.nome.toLowerCase().includes(busca) || p.id.toString().includes(busca)).forEach(p => {
        const btn = document.createElement('button');
        btn.innerHTML = `[${p.id}] ${p.nome} - R$ ${p.preco}`;
        btn.onclick = () => { 
            carrinho.push({...p, qtd: 1}); 
            renderCarrinho(); 
            res.innerHTML = ''; 
            document.getElementById('p-busca').value = ''; 
        };
        res.appendChild(btn);
    });
}

function renderCarrinho() {
    const lista = document.getElementById('lista-itens-pedido');
    lista.innerHTML = ''; let total = 0;
    carrinho.forEach((i, idx) => {
        let sub = i.preco * i.qtd; total += sub;
        lista.innerHTML += `<tr>
            <td>${i.id}</td><td>${i.nome}</td>
            <td><input type="number" value="${i.qtd}" onchange="carrinho[${idx}].qtd=parseFloat(this.value);renderCarrinho()" style="width:40px"></td>
            <td>${i.preco.toFixed(2)}</td><td>${sub.toFixed(2)}</td>
            <td><button onclick="carrinho.splice(${idx},1);renderCarrinho()" class="classic-btn">X</button></td>
        </tr>`;
    });
    const desc = parseFloat(document.getElementById('p-desconto').value) || 0;
    const totalFinal = total * (1 - desc/100);
    document.getElementById('total-pedido').innerText = `Total: R$ ${totalFinal.toFixed(2)}`;
}

function finalizarPedido() {
    if(!carrinho.length) return alert("Carrinho vazio!");
    const total = parseFloat(document.getElementById('total-pedido').innerText.replace('Total: R$ ', ''));
    db.pedidos.push({
        id: Date.now(),
        data: new Date().getTime(),
        cliente: document.getElementById('p-cliente').value.toUpperCase() || "GERAL",
        vendedor: currentUser.user,
        itens: [...carrinho],
        descontoAplicado: parseFloat(document.getElementById('p-desconto').value) || 0,
        total: total,
        status: 'Pendente'
    });
    saveDB(); carrinho = []; renderCarrinho(); document.getElementById('p-cliente').value = '';
    alert("Venda enviada!");
}

// --- APROVAÇÃO E ADMIN ---
function renderConfirmacao() {
    const div = document.getElementById('lista-pendentes'); div.innerHTML = '';
    db.pedidos.filter(p => p.status === 'Pendente').forEach(p => {
        div.innerHTML += `<div class="classic-panel" style="padding:10px; margin-bottom:5px;">
            Pedido #${p.id} - ${p.cliente} - R$ ${p.total.toFixed(2)}
            <button onclick="aprovar(${p.id})" class="classic-btn green">✔ Aprovar</button>
            <button onclick="cancelarPed(${p.id})" class="classic-btn">✖ Cancelar</button>
        </div>`;
    });
}

function aprovar(id) {
    const p = db.pedidos.find(ped => ped.id === id);
    p.status = 'Confirmado';
    p.itens.forEach(item => {
        const prod = db.produtos.find(prod => prod.id == item.id);
        if(prod) prod.qtd -= item.qtd;
    });
    saveDB(); renderConfirmacao();
}

function cancelarPed(id) {
    db.pedidos.find(p => p.id === id).status = 'Cancelado';
    saveDB(); renderConfirmacao();
}

function renderUsuarios() {
    const lista = document.getElementById('lista-usuarios-admin');
    lista.innerHTML = '';
    db.usuarios.forEach(u => {
        lista.innerHTML += `<tr><td>${u.user}</td><td>${u.role}</td><td><button onclick="removerUser('${u.user}')" class="classic-btn">X</button></td></tr>`;
    });
}

function cadastrarUsuario() {
    const u = document.getElementById('new-user').value;
    const p = document.getElementById('new-pass').value;
    const r = document.getElementById('new-role').value;
    db.usuarios.push({user: u, pass: p, role: r});
    saveDB(); renderUsuarios();
}

// --- VENDAS (COM EDIÇÃO DE VALOR UNITÁRIO) ---
function renderCarrinho() {
    const lista = document.getElementById('lista-itens-pedido');
    lista.innerHTML = ''; 
    let totalGeral = 0;

    carrinho.forEach((i, idx) => {
        // O valor 'i.preco' agora pode ser alterado pelo input abaixo
        let subtotal = i.preco * i.qtd; 
        totalGeral += subtotal;

        lista.innerHTML += `<tr>
            <td>${i.id}</td>
            <td>${i.nome}</td>
            <td>
                <input type="number" value="${i.qtd}" 
                onchange="carrinho[${idx}].qtd=parseFloat(this.value)||0; renderCarrinho()" 
                style="width:50px">
            </td>
            <td>
                <input type="number" value="${i.preco.toFixed(2)}" 
                onchange="carrinho[${idx}].preco=parseFloat(this.value)||0; renderCarrinho()" 
                style="width:80px">
            </td>
            <td>R$ ${subtotal.toFixed(2)}</td>
            <td>
                <button onclick="carrinho.splice(${idx},1); renderCarrinho()" class="classic-btn">X</button>
            </td>
        </tr>`;
    });

    const desc = parseFloat(document.getElementById('p-desconto').value) || 0;
    const totalFinal = totalGeral * (1 - desc/100);
    document.getElementById('total-pedido').innerText = `Total: R$ ${totalFinal.toFixed(2)}`;
}

function finalizarPedido() {
    if(!carrinho.length) return alert("Carrinho vazio!");
    
    // Pegamos o total atualizado do campo de texto
    const totalTexto = document.getElementById('total-pedido').innerText.replace('Total: R$ ', '');
    const totalGerado = parseFloat(totalTexto);

    db.pedidos.push({
        id: Date.now(),
        data: new Date().getTime(),
        cliente: document.getElementById('p-cliente').value.toUpperCase() || "GERAL",
        vendedor: currentUser.user,
        itens: JSON.parse(JSON.stringify(carrinho)), // Cópia profunda para salvar os preços alterados
        descontoAplicado: parseFloat(document.getElementById('p-desconto').value) || 0,
        total: totalGerado,
        status: 'Pendente'
    });

    saveDB(); 
    carrinho = []; 
    document.getElementById('p-cliente').value = '';
    document.getElementById('p-desconto').value = '0';
    renderCarrinho(); 
    alert("Venda enviada com sucesso!");
}