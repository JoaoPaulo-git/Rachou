/* Base da lista de mercado: produtos conhecidos e o que costuma ir junto. Funciona sem internet.
   Para mudar uma sugestão, edite aqui: todo nome usado em REFEICOES precisa existir em PRODUTOS. */

// "Nome = outro nome, outro nome": os sinônimos contam como o mesmo produto ("espaguete" já é Macarrão).
const PRODUTOS = [
  // Hortifruti
  'Tomate', 'Tomate-cereja = tomate cereja, tomatinho', 'Cebola', 'Cebola roxa', 'Alho', 'Batata = batata inglesa', 'Batata-doce = batata doce', 'Batata-baroa = mandioquinha, batata baroa',
  'Cenoura', 'Abobrinha', 'Berinjela', 'Pimentão = pimentão verde, pimentão vermelho, pimentão amarelo', 'Pepino', 'Alface', 'Rúcula', 'Agrião', 'Couve = couve manteiga', 'Espinafre',
  'Repolho', 'Brócolis', 'Couve-flor = couve flor', 'Beterraba', 'Chuchu', 'Vagem', 'Quiabo', 'Abóbora = moranga, jerimum', 'Mandioca = aipim, macaxeira', 'Inhame',
  'Milho verde = espiga de milho, milho', 'Cogumelo = champignon, champignons, shitake, shimeji', 'Alho-poró = alho poró', 'Aipo = salsão', 'Gengibre',
  'Pimenta dedo-de-moça = pimenta dedo de moça, pimenta malagueta, pimenta fresca', 'Cheiro-verde = cheiro verde', 'Salsinha = salsa', 'Cebolinha', 'Coentro', 'Manjericão', 'Hortelã',
  'Alecrim', 'Tomilho', 'Sálvia', 'Limão', 'Laranja', 'Banana', 'Maçã', 'Pera', 'Uva', 'Morango', 'Abacaxi', 'Manga', 'Mamão', 'Melancia', 'Melão', 'Maracujá', 'Abacate', 'Kiwi', 'Pêssego',
  'Ameixa', 'Coco = coco fresco', 'Goiaba', 'Framboesa', 'Cereja', 'Frutas = fruta', 'Broto de feijão',
  // Carnes e peixes
  'Carne moída = patinho moído, carne bovina moída', 'Carne = carne bovina, coxão mole, patinho, músculo, lagarto, acém, carne de panela', 'Picanha', 'Alcatra', 'Contrafilé = contra filé',
  'Filé mignon = mignon, filé', 'Maminha', 'Fraldinha', 'Costela = costela bovina', 'Costelinha de porco = costelinha', 'Lombo de porco = lombo, lombo suíno', 'Pernil', 'Bisteca',
  'Carne de porco = carne suína', 'Linguiça = linguiça toscana', 'Linguiça calabresa = calabresa', 'Paio', 'Carne-seca = carne seca, charque, carne de sol', 'Bacon = toucinho defumado',
  'Salsicha', 'Hambúrguer', 'Frango = frango inteiro, sobrecoxa, coxa, sobrecoxas', 'Peito de frango = filé de frango', 'Asa de frango = coxinha da asa, asinha', 'Peru', 'Pato', 'Cordeiro',
  'Peixe = filé de peixe, tilápia, pescada, robalo', 'Bacalhau', 'Salmão', 'Camarão', 'Lula', 'Polvo', 'Mexilhão = marisco', 'Carne de siri = siri, caranguejo',
  // Frios e laticínios
  'Leite', 'Leite em pó', 'Leite de aveia', 'Ovos = ovo, gema, clara', 'Manteiga', 'Margarina', 'Queijo', 'Queijo coalho', 'Queijo minas',
  'Muçarela = mussarela, mozarela, queijo mussarela, mozzarella', 'Queijo prato', 'Queijo ralado = parmesão, queijo parmesão, queijo parmesão ralado', 'Queijo provolone = provolone',
  'Gorgonzola = roquefort', 'Ricota', 'Cream cheese', 'Requeijão = catupiry', 'Creme de leite = creme de leite fresco', 'Iogurte', 'Leite fermentado', 'Presunto', 'Presunto cru = parma',
  'Peito de peru', 'Salame', 'Mortadela', 'Azeitona = azeitona preta, azeitona verde', 'Chantilly',
  // Padaria
  'Pão = pão francês, pãozinho, pão integral', 'Pão de forma', 'Pão de hambúrguer', 'Pão de hot dog = pão de cachorro quente', 'Pão de alho', 'Pão de queijo', 'Pão italiano',
  'Pão sírio = pão árabe', 'Torrada', 'Farinha de rosca = pão ralado', 'Bolo', 'Massa de pizza', 'Massa folhada', 'Massa de pastel', 'Massa de lasanha',
  // Mercearia
  'Arroz', 'Arroz arbóreo = arroz arbório', 'Feijão = feijão carioca', 'Feijão preto', 'Lentilha', 'Grão-de-bico = grão de bico', 'Macarrão = espaguete, penne, talharim, fusilli, parafuso',
  'Lasanha', 'Nhoque', 'Molho de tomate = polpa de tomate, passata', 'Extrato de tomate = massa de tomate', 'Tomate pelado',
  'Óleo = óleo de soja, óleo de girassol, óleo de milho, óleo de canola', 'Azeite = azeite de oliva', 'Vinagre = vinagre balsâmico, vinagre branco', 'Sal', 'Sal grosso',
  'Açúcar = açúcar refinado', 'Açúcar mascavo', 'Açúcar de confeiteiro', 'Adoçante', 'Farinha de trigo = farinha', 'Farinha de mandioca', 'Farofa', 'Fubá', 'Amido de milho = maisena',
  'Polvilho = polvilho azedo, polvilho doce', 'Tapioca', 'Aveia = flocos de aveia, farelo de aveia', 'Granola', 'Fermento em pó = fermento, fermento químico', 'Fermento biológico',
  'Pimenta-do-reino = pimenta do reino, pimenta', 'Orégano', 'Louro = folha de louro, folhas de louro', 'Colorau = urucum', 'Páprica = páprica doce, páprica picante', 'Cominho', 'Curry',
  'Açafrão = cúrcuma', 'Canela = canela em pó, canela em pau', 'Cravo = cravo da índia', 'Noz-moscada = noz moscada', 'Baunilha = essência de baunilha',
  'Caldo de galinha = caldo de frango, cubo de caldo', 'Caldo de carne', 'Caldo de legumes', 'Maionese', 'Ketchup = catchup', 'Mostarda', 'Molho de soja = shoyu, molho shoyu',
  'Molho inglês', 'Molho de pimenta', 'Molho barbecue = barbecue', 'Molho pesto', 'Leite de coco', 'Azeite de dendê = dendê, óleo de dendê', 'Coco ralado', 'Leite condensado',
  'Doce de leite', 'Goiabada', 'Mel', 'Geleia', 'Chocolate = chocolate ao leite, chocolate meio amargo', 'Chocolate em pó = cacau em pó', 'Chocolate granulado', 'Achocolatado',
  'Creme de avelã = nutella', 'Gelatina', 'Biscoito maisena = biscoito maria', 'Biscoito champanhe', 'Biscoito = bolacha', 'Bolacha de água e sal', 'Palmito', 'Ervilha', 'Atum', 'Sardinha',
  'Alcaparra', 'Tomate seco', 'Batata palha', 'Nozes', 'Castanha-de-caju = castanha de caju', 'Castanha-do-pará = castanha do pará', 'Amêndoa = amêndoas', 'Amendoim',
  'Uva-passa = uvas passas, uva passa, passas', 'Ameixa seca', 'Damasco', 'Gergelim', 'Salgadinho', 'Milho de pipoca = pipoca', 'Sopa pronta', 'Macarrão instantâneo = miojo',
  'Barra de cereal', 'Cereal', 'Café', 'Chá', 'Tortilha', 'Folha de nori = alga nori', 'Vinho branco', 'Vinho tinto = vinho', 'Aletria', 'Pasta de amendoim', 'Linhaça', 'Quinoa',
  'Trigo para quibe', 'Papinha',
  // Bebidas
  'Água', 'Água com gás', 'Água de coco', 'Água tônica', 'Refrigerante = coca, coca cola, guaraná', 'Suco = suco de uva', 'Energético', 'Cerveja', 'Chope',
  'Espumante = champanhe, champagne', 'Vodka = vodca', 'Gin', 'Rum', 'Cachaça = pinga', 'Whisky = uísque', 'Tequila', 'Conhaque', 'Licor', 'Leite achocolatado',
  // Congelados
  'Gelo', 'Sorvete = sorvete de creme', 'Batata frita congelada = batata frita', 'Pizza', 'Polpa de fruta', 'Açaí', 'Nuggets',
  // Churrasco e descartáveis
  'Carvão', 'Acendedor', 'Fósforo', 'Isqueiro', 'Espetos = palito de churrasco, espetinho', 'Copos descartáveis = copo descartável, copos', 'Pratos descartáveis', 'Talheres descartáveis',
  'Guardanapo', 'Papel-alumínio = papel alumínio', 'Filme plástico', 'Papel-manteiga', 'Saco para freezer', 'Palito de dente', 'Abridor', 'Saca-rolhas', 'Filtro de café', 'Vela',
  // Limpeza
  'Papel higiênico', 'Papel toalha', 'Detergente', 'Esponja', 'Saco de lixo', 'Sabão em pó', 'Amaciante', 'Desinfetante', 'Água sanitária', 'Limpador multiuso = multiuso', 'Álcool',
  'Pano de prato', 'Pano de chão', 'Inseticida', 'Pilha',
  // Higiene e farmácia
  'Sabonete', 'Shampoo', 'Condicionador', 'Pasta de dente', 'Escova de dente', 'Fio dental', 'Desodorante', 'Absorvente', 'Lenço umedecido', 'Fralda', 'Protetor solar', 'Pós-sol',
  'Repelente', 'Curativo', 'Remédio para dor', 'Antialérgico', 'Antiácido = sal de fruta', 'Soro fisiológico', 'Álcool em gel', 'Cotonete', 'Ração',
];

// Refeições e ocasiões. s: o quanto cada produto da lista indica a ocasião (aparece a partir de 3 pontos somados);
// i: o que não pode faltar nela, do mais ao menos importante.
const REFEICOES = [
  {t:'o churrasco', s:{'Carvão':3, 'Picanha':3, 'Fraldinha':3, 'Maminha':3, 'Costela':2, 'Alcatra':2, 'Linguiça':3, 'Pão de alho':2, 'Queijo coalho':2, 'Asa de frango':2, 'Sal grosso':2, 'Contrafilé':2},
    i:['Carvão', 'Sal grosso', 'Acendedor', 'Pão de alho', 'Linguiça', 'Farofa', 'Queijo coalho', 'Gelo', 'Tomate', 'Cebola', 'Vinagre']},
  {t:'a macarronada', s:{'Macarrão':3, 'Nhoque':3, 'Molho de tomate':1}, i:['Molho de tomate', 'Queijo ralado', 'Alho', 'Carne moída', 'Cebola', 'Azeite', 'Manjericão']},
  {t:'a lasanha', s:{'Massa de lasanha':4, 'Lasanha':4}, i:['Molho de tomate', 'Muçarela', 'Presunto', 'Carne moída', 'Queijo ralado', 'Creme de leite']},
  {t:'o hambúrguer', s:{'Hambúrguer':4, 'Pão de hambúrguer':4}, i:['Pão de hambúrguer', 'Hambúrguer', 'Queijo prato', 'Bacon', 'Alface', 'Tomate', 'Maionese', 'Ketchup', 'Batata frita congelada']},
  {t:'o cachorro-quente', s:{'Salsicha':4, 'Pão de hot dog':4}, i:['Pão de hot dog', 'Salsicha', 'Molho de tomate', 'Batata palha', 'Milho verde', 'Ketchup', 'Mostarda', 'Maionese']},
  {t:'o strogonoff', s:{'Creme de leite':1, 'Batata palha':2, 'Cogumelo':1, 'Peito de frango':1, 'Filé mignon':1}, i:['Creme de leite', 'Batata palha', 'Cogumelo', 'Ketchup', 'Mostarda', 'Arroz', 'Cebola']},
  {t:'a feijoada', s:{'Feijão preto':3, 'Paio':3, 'Carne-seca':2, 'Costelinha de porco':1}, i:['Feijão preto', 'Paio', 'Carne-seca', 'Linguiça calabresa', 'Bacon', 'Couve', 'Laranja', 'Farofa', 'Arroz', 'Louro']},
  {t:'o arroz com feijão', s:{'Arroz':3, 'Feijão':3}, i:['Arroz', 'Feijão', 'Alho', 'Cebola', 'Óleo', 'Sal', 'Farofa', 'Ovos']},
  {t:'o peixe', s:{'Peixe':3, 'Salmão':3}, i:['Limão', 'Azeite', 'Alho', 'Coentro', 'Batata', 'Tomate', 'Arroz']},
  {t:'a moqueca', s:{'Azeite de dendê':4, 'Leite de coco':1, 'Peixe':1, 'Camarão':1}, i:['Leite de coco', 'Azeite de dendê', 'Pimentão', 'Tomate', 'Cebola', 'Coentro', 'Arroz', 'Farinha de mandioca']},
  {t:'o camarão', s:{'Camarão':3}, i:['Alho', 'Limão', 'Azeite', 'Manteiga', 'Arroz', 'Requeijão', 'Coentro']},
  {t:'o bacalhau', s:{'Bacalhau':4}, i:['Batata', 'Azeite', 'Cebola', 'Azeitona', 'Ovos', 'Pimentão', 'Alho']},
  {t:'o frango', s:{'Frango':3, 'Peito de frango':3}, i:['Alho', 'Limão', 'Batata', 'Cebola', 'Arroz', 'Páprica', 'Óleo']},
  {t:'a carne moída', s:{'Carne moída':3}, i:['Cebola', 'Alho', 'Molho de tomate', 'Batata', 'Cheiro-verde', 'Arroz']},
  {t:'a pizza', s:{'Massa de pizza':4}, i:['Molho de tomate', 'Muçarela', 'Linguiça calabresa', 'Orégano', 'Azeitona', 'Tomate', 'Cebola']},
  {t:'a tábua de frios', s:{'Gorgonzola':2, 'Salame':2, 'Presunto cru':3, 'Queijo provolone':2, 'Torrada':1, 'Vinho tinto':1}, i:['Queijo provolone', 'Salame', 'Azeitona', 'Torrada', 'Uva', 'Geleia', 'Nozes', 'Pão italiano', 'Palito de dente']},
  {t:'a salada', s:{'Alface':3, 'Rúcula':3, 'Agrião':3, 'Tomate-cereja':2, 'Palmito':1, 'Pepino':1}, i:['Tomate', 'Azeite', 'Limão', 'Pepino', 'Cebola roxa', 'Palmito', 'Milho verde', 'Queijo minas']},
  {t:'o café da manhã', s:{'Café':3, 'Pão':2, 'Pão de forma':3, 'Granola':3, 'Iogurte':2, 'Presunto':2, 'Pão de queijo':3, 'Requeijão':2, 'Leite':2, 'Manteiga':1}, i:['Café', 'Filtro de café', 'Leite', 'Pão', 'Manteiga', 'Ovos', 'Presunto', 'Muçarela', 'Frutas', 'Suco', 'Açúcar', 'Iogurte']},
  {t:'a tapioca', s:{'Tapioca':4}, i:['Queijo coalho', 'Manteiga', 'Coco ralado', 'Leite condensado', 'Presunto', 'Ovos']},
  {t:'o açaí', s:{'Açaí':4}, i:['Banana', 'Granola', 'Leite em pó', 'Leite condensado', 'Morango', 'Mel']},
  {t:'a caipirinha', s:{'Cachaça':4, 'Vodka':2, 'Limão':1}, i:['Limão', 'Gelo', 'Açúcar', 'Morango', 'Maracujá', 'Copos descartáveis']},
  {t:'o gin tônica', s:{'Gin':4, 'Água tônica':2}, i:['Água tônica', 'Gelo', 'Limão', 'Pepino', 'Alecrim', 'Copos descartáveis']},
  {t:'as bebidas', s:{'Cerveja':3, 'Chope':3, 'Refrigerante':3, 'Whisky':3, 'Rum':3, 'Energético':3}, i:['Gelo', 'Água', 'Copos descartáveis', 'Limão', 'Refrigerante', 'Amendoim', 'Saco de lixo']},
  {t:'o vinho', s:{'Vinho tinto':3, 'Vinho branco':3, 'Espumante':3}, i:['Saca-rolhas', 'Água', 'Salame', 'Queijo provolone', 'Uva', 'Torrada', 'Azeitona']},
  {t:'o brigadeiro', s:{'Chocolate em pó':3, 'Chocolate granulado':4, 'Leite condensado':2}, i:['Leite condensado', 'Chocolate em pó', 'Manteiga', 'Chocolate granulado', 'Creme de leite']},
  {t:'o bolo', s:{'Farinha de trigo':3, 'Fermento em pó':4}, i:['Ovos', 'Leite', 'Açúcar', 'Fermento em pó', 'Manteiga', 'Óleo', 'Farinha de trigo']},
  {t:'o cinema em casa', s:{'Milho de pipoca':4}, i:['Óleo', 'Sal', 'Refrigerante', 'Chocolate', 'Manteiga', 'Guardanapo']},
  {t:'os tacos e a guacamole', s:{'Tortilha':4, 'Abacate':2}, i:['Abacate', 'Limão', 'Coentro', 'Tomate', 'Cebola roxa', 'Carne moída', 'Muçarela', 'Pimenta dedo-de-moça']},
  {t:'o sushi', s:{'Folha de nori':4}, i:['Arroz', 'Salmão', 'Cream cheese', 'Molho de soja', 'Pepino', 'Gengibre']},
  {t:'a sopa', s:{'Batata-baroa':2, 'Abóbora':2, 'Alho-poró':2, 'Caldo de legumes':2, 'Aipo':2}, i:['Batata', 'Cenoura', 'Caldo de legumes', 'Bacon', 'Creme de leite', 'Pão italiano', 'Queijo ralado']},
  {t:'a praia', s:{'Protetor solar':3, 'Água de coco':2, 'Pós-sol':3}, i:['Protetor solar', 'Água', 'Gelo', 'Pós-sol', 'Salgadinho', 'Frutas', 'Saco de lixo', 'Copos descartáveis']},
  {t:'o bebê', s:{'Fralda':4, 'Papinha':4}, i:['Lenço umedecido', 'Fralda', 'Papinha', 'Leite', 'Banana', 'Água']},
  {t:'a casa', s:{'Papel higiênico':3, 'Detergente':3, 'Esponja':3, 'Desinfetante':3, 'Saco de lixo':2}, i:['Papel higiênico', 'Detergente', 'Esponja', 'Saco de lixo', 'Papel toalha', 'Pano de prato', 'Sabonete', 'Desinfetante', 'Fósforo']},
];
