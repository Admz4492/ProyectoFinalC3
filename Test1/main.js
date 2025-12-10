// ============================================
// main.js - Transformador de Gramáticas Formales
// Implementación completa por un desarrollador full-stack senior
// ============================================

// ---------- Clase Principal: GrammarParser ----------
class GrammarParser {
    constructor(inputText) {
        this.input = inputText;
        this.variables = new Set();
        this.terminals = new Set();
        this.productions = new Map();
        this.startSymbol = '';
        this.logs = [];
    }

    parse() {
        this.log('=== Iniciando análisis de gramática ===', 'verbose');
        const lines = this.input.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
        
        if (lines.length === 0) {
            throw new Error('Gramática vacía');
        }

        // Determinar símbolo inicial (primera producción)
        const firstLine = lines[0];
        const firstMatch = firstLine.match(/^([A-Z])\s*[-→>]\s*(.+)/);
        if (!firstMatch) {
            throw new Error(`Formato inválido en primera línea: ${firstLine}`);
        }
        this.startSymbol = firstMatch[1];
        this.log(`Símbolo inicial detectado: ${this.startSymbol}`, 'normal');

        // Procesar cada línea
        for (const line of lines) {
            this.log(`Procesando línea: ${line}`, 'verbose');
            const match = line.match(/^([A-Z])\s*[-→>]\s*(.+)/);
            if (!match) continue;

            const variable = match[1];
            const rhs = match[2].trim();
            
            this.variables.add(variable);
            
            // Dividir alternativas
            const alternatives = rhs.split('|').map(alt => alt.trim()).filter(alt => alt);
            
            if (!this.productions.has(variable)) {
                this.productions.set(variable, []);
            }
            
            for (const alt of alternatives) {
                // Identificar símbolos
                const symbols = [];
                let i = 0;
                while (i < alt.length) {
                    const char = alt[i];
                    
                    // Manejar símbolos de vacío
                    if (char === 'λ' || char === 'ε' || alt.startsWith('eps', i)) {
                        symbols.push('λ');
                        i += char === 'λ' || char === 'ε' ? 1 : 3;
                        continue;
                    }
                    
                    // Variables (mayúsculas)
                    if (/[A-Z]/.test(char)) {
                        symbols.push(char);
                        i++;
                        continue;
                    }
                    
                    // Terminales (cualquier otro carácter, excepto espacios)
                    if (char !== ' ') {
                        this.terminals.add(char);
                        symbols.push(char);
                    }
                    i++;
                }
                
                if (symbols.length === 0) {
                    symbols.push('λ');
                }
                
                this.productions.get(variable).push(symbols);
                this.log(`  Añadida producción: ${variable} → ${symbols.join('')}`, 'verbose');
            }
        }

        // Añadir terminales explícitamente mencionados
        this.log(`Variables: {${Array.from(this.variables).join(', ')}}`, 'normal');
        this.log(`Terminales: {${Array.from(this.terminals).join(', ')}}`, 'normal');
        this.log('=== Análisis completado ===', 'verbose');
        return this;
    }

    // ---------- Algoritmo 1: Eliminar Variables Inútiles ----------
    removeUselessVariables() {
        this.log('\n=== Eliminando variables inútiles ===', 'normal');
        
        // Paso 1: Eliminar variables no generadoras
        this.log('Paso 1: Identificar variables generadoras', 'normal');
        const generating = this._findGeneratingVariables();
        this.log(`Generadoras: {${Array.from(generating).join(', ')}}`, 'normal');
        
        // Eliminar producciones con variables no generadoras
        const newProductions = new Map();
        for (const [varName, prods] of this.productions) {
            if (!generating.has(varName)) {
                this.log(`Eliminada variable no generadora: ${varName}`, 'normal');
                continue;
            }
            
            const filteredProds = prods.filter(symbols => 
                symbols.every(s => 
                    s === 'λ' || 
                    this.terminals.has(s) || 
                    generating.has(s)
                )
            );
            
            if (filteredProds.length > 0) {
                newProductions.set(varName, filteredProds);
            }
        }
        
        this.productions = newProductions;
        this.variables = new Set(this.productions.keys());
        
        // Paso 2: Eliminar variables no alcanzables
        this.log('Paso 2: Identificar variables alcanzables', 'normal');
        const reachable = this._findReachableVariables();
        this.log(`Alcanzables: {${Array.from(reachable).join(', ')}}`, 'normal');
        
        // Filtrar solo alcanzables
        const finalProductions = new Map();
        for (const [varName, prods] of this.productions) {
            if (reachable.has(varName)) {
                finalProductions.set(varName, prods);
            } else {
                this.log(`Eliminada variable no alcanzable: ${varName}`, 'normal');
            }
        }
        
        this.productions = finalProductions;
        this.variables = new Set(this.productions.keys());
        
        // Actualizar terminales (solo los que aparecen en producciones)
        this.terminals.clear();
        for (const prods of this.productions.values()) {
            for (const symbols of prods) {
                for (const s of symbols) {
                    if (s !== 'λ' && !this.variables.has(s)) {
                        this.terminals.add(s);
                    }
                }
            }
        }
        
        this.log('=== Eliminación de variables inútiles completada ===', 'normal');
        return this;
    }

    _findGeneratingVariables() {
        const generating = new Set();
        
        // Variables que producen λ directamente
        for (const [varName, prods] of this.productions) {
            for (const symbols of prods) {
                if (symbols.length === 1 && symbols[0] === 'λ') {
                    generating.add(varName);
                    break;
                }
            }
        }
        
        // Variables que producen solo terminales
        for (const [varName, prods] of this.productions) {
            for (const symbols of prods) {
                if (symbols.every(s => this.terminals.has(s))) {
                    generating.add(varName);
                    break;
                }
            }
        }
        
        // Cierre: añadir variables que producen combinaciones de generadoras
        let changed = true;
        while (changed) {
            changed = false;
            for (const [varName, prods] of this.productions) {
                if (generating.has(varName)) continue;
                
                for (const symbols of prods) {
                    if (symbols.every(s => 
                        s === 'λ' || 
                        this.terminals.has(s) || 
                        generating.has(s)
                    )) {
                        generating.add(varName);
                        changed = true;
                        break;
                    }
                }
            }
        }
        
        return generating;
    }

    _findReachableVariables() {
        const reachable = new Set([this.startSymbol]);
        const stack = [this.startSymbol];
        
        while (stack.length > 0) {
            const current = stack.pop();
            if (!this.productions.has(current)) continue;
            
            for (const symbols of this.productions.get(current)) {
                for (const s of symbols) {
                    if (this.variables.has(s) && !reachable.has(s)) {
                        reachable.add(s);
                        stack.push(s);
                    }
                }
            }
        }
        
        return reachable;
    }

    // ---------- Algoritmo 2: Eliminar Producciones λ ----------
    removeLambdaProductions() {
        this.log('\n=== Eliminando producciones λ ===', 'normal');
        
        // Paso 1: Identificar variables anulables
        const nullable = this._findNullableVariables();
        this.log(`Variables anulables: {${Array.from(nullable).join(', ')}}`, 'normal');
        
        // Paso 2: Construir nuevas producciones sin λ (excepto posiblemente S → λ)
        const newProductions = new Map();
        const lambdaInStart = nullable.has(this.startSymbol);
        
        for (const [varName, prods] of this.productions) {
            const newProds = [];
            
            for (const symbols of prods) {
                // Si la producción es λ sola, manejarla aparte
                if (symbols.length === 1 && symbols[0] === 'λ') {
                    if (varName === this.startSymbol && lambdaInStart) {
                        newProds.push(['λ']);
                        this.log(`Mantenida producción λ en símbolo inicial`, 'normal');
                    }
                    continue;
                }
                
                // Generar todas las combinaciones omitiendo variables anulables
                const positions = symbols
                    .map((s, idx) => nullable.has(s) ? idx : -1)
                    .filter(idx => idx !== -1);
                
                // Todas las combinaciones de omitir anulables
                const combinations = this._generateCombinations(positions.length);
                
                for (const comb of combinations) {
                    const newSymbols = [];
                    for (let i = 0; i < symbols.length; i++) {
                        const isNullablePos = positions.includes(i);
                        const shouldInclude = !isNullablePos || comb[positions.indexOf(i)] === 1;
                        
                        if (shouldInclude) {
                            newSymbols.push(symbols[i]);
                        }
                    }
                    
                    // No añadir producciones vacías (a menos que sea λ explícito)
                    if (newSymbols.length > 0) {
                        newProds.push(newSymbols);
                    } else if (varName === this.startSymbol && lambdaInStart) {
                        // Si S es anulable y llegamos aquí, añadir λ
                        if (!newProds.some(p => p.length === 1 && p[0] === 'λ')) {
                            newProds.push(['λ']);
                        }
                    }
                }
            }
            
            // Eliminar duplicados
            const uniqueProds = this._removeDuplicateProductions(newProds);
            if (uniqueProds.length > 0) {
                newProductions.set(varName, uniqueProds);
            }
        }
        
        this.productions = newProductions;
        
        // Actualizar variables
        this.variables = new Set(this.productions.keys());
        
        this.log('=== Eliminación de producciones λ completada ===', 'normal');
        return this;
    }

    _findNullableVariables() {
        const nullable = new Set();
        
        // Paso 1: Variables que producen λ directamente
        for (const [varName, prods] of this.productions) {
            for (const symbols of prods) {
                if (symbols.length === 1 && symbols[0] === 'λ') {
                    nullable.add(varName);
                    break;
                }
            }
        }
        
        // Paso 2: Propagación
        let changed = true;
        while (changed) {
            changed = false;
            for (const [varName, prods] of this.productions) {
                if (nullable.has(varName)) continue;
                
                for (const symbols of prods) {
                    if (symbols.every(s => nullable.has(s) || s === 'λ')) {
                        nullable.add(varName);
                        changed = true;
                        break;
                    }
                }
            }
        }
        
        return nullable;
    }

    _generateCombinations(length) {
        const result = [];
        for (let i = 0; i < (1 << length); i++) {
            const comb = [];
            for (let j = 0; j < length; j++) {
                comb.push((i >> j) & 1);
            }
            result.push(comb);
        }
        return result;
    }

    // ---------- Algoritmo 3: Eliminar Producciones Unitarias ----------
    removeUnitProductions() {
        this.log('\n=== Eliminando producciones unitarias ===', 'normal');
        
        const newProductions = new Map();
        
        for (const [varName, prods] of this.productions) {
            const unitPairs = this._findUnitPairs(varName);
            this.log(`Pares unitarios para ${varName}: ${Array.from(unitPairs).join(', ')}`, 'verbose');
            
            const newProds = [];
            
            // Añadir producciones no unitarias originales
            for (const symbols of prods) {
                if (!(symbols.length === 1 && this.variables.has(symbols[0]))) {
                    newProds.push(symbols);
                }
            }
            
            // Añadir producciones de los pares unitarios
            for (const unitVar of unitPairs) {
                if (this.productions.has(unitVar)) {
                    for (const symbols of this.productions.get(unitVar)) {
                        if (!(symbols.length === 1 && symbols[0] === unitVar)) {
                            newProds.push(symbols);
                        }
                    }
                }
            }
            
            // Eliminar duplicados
            const uniqueProds = this._removeDuplicateProductions(newProds);
            newProductions.set(varName, uniqueProds);
        }
        
        this.productions = newProductions;
        this.log('=== Eliminación de producciones unitarias completada ===', 'normal');
        return this;
    }

    _findUnitPairs(startVar) {
        const pairs = new Set([startVar]);
        const stack = [startVar];
        
        while (stack.length > 0) {
            const current = stack.pop();
            if (!this.productions.has(current)) continue;
            
            for (const symbols of this.productions.get(current)) {
                if (symbols.length === 1 && this.variables.has(symbols[0])) {
                    const unitVar = symbols[0];
                    if (!pairs.has(unitVar)) {
                        pairs.add(unitVar);
                        stack.push(unitVar);
                    }
                }
            }
        }
        
        return pairs;
    }

    // ---------- Algoritmo 4: Convertir a Forma Normal de Chomsky ----------
    toChomskyNormalForm() {
        this.log('\n=== Iniciando conversión a Forma Normal de Chomsky ===', 'normal');
        
        // Paso 0: Limpieza previa (en orden correcto)
        this.log('Paso 0: Limpieza previa de la gramática', 'normal');
        this.removeLambdaProductions();
        this.removeUnitProductions();
        this.removeUselessVariables();
        
        // Paso 1: Crear nuevas variables para terminales en reglas largas
        this.log('Paso 1: Sustituir terminales en reglas largas', 'normal');
        const terminalVars = new Map();
        let nextVarIdx = 0;
        
        // Mapear cada terminal a una nueva variable
        for (const term of this.terminals) {
            const newVar = `T${nextVarIdx++}`;
            terminalVars.set(term, newVar);
            this.variables.add(newVar);
            this.productions.set(newVar, [[term]]);
            this.log(`  Terminal ${term} → Variable ${newVar}`, 'verbose');
        }
        
        // Paso 2: Sustituir terminales en producciones largas (> 2 símbolos)
        const newProductions = new Map();
        for (const [varName, prods] of this.productions) {
            const newProds = [];
            for (const symbols of prods) {
                // Si la producción es λ o un solo terminal/variable, mantenerla
                if (symbols.length === 1 || (symbols.length === 2 && 
                    (this.variables.has(symbols[0]) || symbols[0] === 'λ') && 
                    (this.variables.has(symbols[1]) || symbols[1] === 'λ'))) {
                    newProds.push(symbols);
                    continue;
                }
                
                // Sustituir terminales en producciones
                const substituted = symbols.map(s => 
                    this.terminals.has(s) ? terminalVars.get(s) : s
                );
                
                // Binarizar si es necesario
                if (substituted.length <= 2) {
                    newProds.push(substituted);
                } else {
                    // Binarización: crear nuevas variables para cada par
                    let current = substituted[0];
                    for (let i = 1; i < substituted.length - 1; i++) {
                        const newVar = `B${nextVarIdx++}`;
                        this.variables.add(newVar);
                        this.productions.set(newVar, [[current, substituted[i]]]);
                        current = newVar;
                        this.log(`  Creada variable intermedia ${newVar} → ${current} ${substituted[i]}`, 'verbose');
                    }
                    newProds.push([current, substituted[substituted.length - 1]]);
                }
            }
            newProductions.set(varName, newProds);
        }
        
        // Combinar con las producciones de variables terminales
        for (const [term, varName] of terminalVars) {
            newProductions.set(varName, [[term]]);
        }
        
        this.productions = newProductions;
        
        // Paso 3: Eliminar producciones con λ (excepto posiblemente S → λ)
        for (const [varName, prods] of this.productions) {
            const filtered = prods.filter(symbols => 
                !(symbols.length === 1 && symbols[0] === 'λ') ||
                (varName === this.startSymbol)
            );
            this.productions.set(varName, filtered);
        }
        
        // Paso 4: Eliminar variables inútiles nuevamente
        this.removeUselessVariables();
        
        this.log('=== Conversión a CNF completada ===', 'normal');
        return this;
    }

    // ---------- Utilidades ----------
    _removeDuplicateProductions(prods) {
        const seen = new Set();
        const result = [];
        
        for (const symbols of prods) {
            const key = symbols.join('|');
            if (!seen.has(key)) {
                seen.add(key);
                result.push(symbols);
            }
        }
        
        return result;
    }

    log(message, level) {
        this.logs.push({message, level, timestamp: new Date().toISOString().split('T')[1].slice(0, -1)});
    }

    getLogs(levelFilter = 'normal') {
        const levels = {none: 0, normal: 1, verbose: 2};
        const filterLevel = levels[levelFilter] || 1;
        return this.logs.filter(entry => levels[entry.level] <= filterLevel)
                       .map(entry => `[${entry.timestamp}] ${entry.message}`)
                       .join('\n');
    }

    toString() {
        const lines = [];
        const sortedVars = Array.from(this.variables).sort();
        
        for (const varName of sortedVars) {
            if (!this.productions.has(varName) || this.productions.get(varName).length === 0) {
                continue;
            }
            
            const prods = this.productions.get(varName);
            const alternatives = prods.map(symbols => 
                symbols.map(s => s === 'λ' ? 'λ' : s).join('')
            ).join(' | ');
            
            lines.push(`${varName} -> ${alternatives}`);
        }
        
        return lines.join('\n');
    }
}

// ---------- Interfaz de Usuario ----------
class GrammarApp {
    constructor() {
        this.initUI();
        this.bindEvents();
    }

    initUI() {
        // Ya está construido en el HTML
    }

    bindEvents() {
        document.getElementById('transformBtn').addEventListener('click', () => this.transform());
        document.getElementById('logsHeader').addEventListener('click', () => this.toggleLogs());
    }

    transform() {
        const input = document.getElementById('grammarInput').value;
        const algorithm = document.getElementById('algorithmSelect').value;
        const logLevel = document.getElementById('logging').value;
        
        if (!input.trim()) {
            this.showOutput('❌ Error: Por favor ingresa una gramática.');
            this.showLogs('Error: No se proporcionó gramática.');
            return;
        }
        
        try {
            const parser = new GrammarParser(input);
            parser.parse();
            
            // Aplicar algoritmo seleccionado
            switch (algorithm) {
                case 'removeUseless':
                    parser.removeUselessVariables();
                    break;
                case 'removeLambda':
                    parser.removeLambdaProductions();
                    break;
                case 'removeUnit':
                    parser.removeUnitProductions();
                    break;
                case 'toCNF':
                    parser.toChomskyNormalForm();
                    break;
            }
            
            // Mostrar resultados
            const output = parser.toString();
            const logs = parser.getLogs(logLevel);
            
            this.showOutput(output || '(Gramática vacía resultante)');
            this.showLogs(logs || 'No hay logs disponibles.');
            
            // Actualizar contadores
            const varCount = parser.variables.size;
            const termCount = parser.terminals.size;
            const prodCount = Array.from(parser.productions.values())
                                  .reduce((sum, prods) => sum + prods.length, 0);
            
            document.getElementById('output').innerHTML = 
                `📊 <strong>Estadísticas:</strong> ${varCount} variables, ${termCount} terminales, ${prodCount} producciones\n\n` +
                `<strong>Gramática resultante:</strong>\n${this.escapeHtml(output)}`;
                
        } catch (error) {
            this.showOutput(`❌ Error: ${error.message}`);
            this.showLogs(`Error en el procesamiento: ${error.stack || error.message}`);
        }
    }

    showOutput(content) {
        document.getElementById('output').textContent = content;
    }

    showLogs(content) {
        const logsContent = document.getElementById('logsContent');
        logsContent.textContent = content || 'No hay logs disponibles.';
        
        // Auto-expandir si hay logs
        if (content && content.trim() && !content.includes('No hay logs')) {
            logsContent.style.display = 'block';
            document.getElementById('logsToggle').textContent = '▲';
        }
    }

    toggleLogs() {
        const logsContent = document.getElementById('logsContent');
        const toggle = document.getElementById('logsToggle');
        
        if (logsContent.style.display === 'none') {
            logsContent.style.display = 'block';
            toggle.textContent = '▲';
        } else {
            logsContent.style.display = 'none';
            toggle.textContent = '▼';
        }
    }

    escapeHtml(text) {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
}

// ---------- Inicialización ----------
document.addEventListener('DOMContentLoaded', () => {
    window.app = new GrammarApp();
    
    // Gramática de ejemplo
    document.getElementById('grammarInput').value = 
        `S -> aS | bB | λ\nA -> aA | a\nB -> bB | λ\nC -> cC | c`;
    
    console.log('✅ Aplicación de transformación de gramáticas inicializada.');
    console.log('🧪 Algoritmos disponibles:');
    console.log('   1. Eliminar variables inútiles (generadoras + alcanzables)');
    console.log('   2. Eliminar producciones λ (con manejo de S → λ)');
    console.log('   3. Eliminar producciones unitarias (cierre de pares)');
    console.log('   4. Convertir a CNF (limpieza + terminales + binarización)');
});