/**
 * AI SECOND BRAIN — CLI de Vinculação de Repositórios Existentes (Brownfield)
 *
 * Uso:
 *   node scripts/link-project.js <nome-do-projeto> <caminho-absoluto-da-pasta>
 *   npm run project:link <nome-do-projeto> <caminho-absoluto-da-pasta>
 *
 * Arquitetura SSOT: Delega 100% da vinculação e inicialização de contratos/pontes
 * para `scripts/project-linker.js` (o mesmo motor usado pela tela do Cockpit e pelo Auto-Onboarding).
 */

const fs = require('fs');
const path = require('path');
const { tr } = require('./i18n-cli');
const { linkExternalProject } = require('./project-linker');

const ROOT_DIR = path.resolve(__dirname, '..');

// 1. Leitura de Argumentos (ignorando flags de idioma)
const args = process.argv.slice(2).filter(a => !a.startsWith('--lang') && a !== '--en' && a !== '--pt');
const projectName = args[0];
const targetPathRaw = args[1];

function showHelp() {
    console.log('\n🔗 ════════════════════════════════════════════════════════════');
    console.log(tr(
        '   AI SECOND BRAIN — VINCULADOR DE REPOSITÓRIO EXTERNO',
        '   AI SECOND BRAIN — EXTERNAL REPOSITORY LINKER'
    ));
    console.log('════════════════════════════════════════════════════════════');
    console.log(tr('\nUso:', '\nUsage:'));
    console.log(tr(
        '   npm run project:link <nome-do-projeto> <caminho-da-pasta-externa>',
        '   npm run project:link <project-name> <external-folder-path>'
    ));
    console.log(tr('\nExemplos:', '\nExamples:'));
    console.log('   npm run project:link my-system "C:\\Projetos\\SaaS\\MySystem"');
    console.log('   npm run project:link payments-api "/home/user/code/payments-api"\n');
}

if (!projectName || !targetPathRaw || projectName === '--help' || projectName === '-h') {
    showHelp();
    process.exit(projectName && targetPathRaw ? 0 : 1);
}

const previewTarget = path.resolve(String(targetPathRaw).trim().replace(/^["']|["']$/g, ''));
const previewSafeName = projectName.trim().replace(/[^a-zA-Z0-9_\-]/g, '-');
const previewDest = path.join(ROOT_DIR, 'projects', previewSafeName);

console.log(tr(
    `\n🔗 Vinculando repositório externo '${previewSafeName}'...`,
    `\n🔗 Linking external repository '${previewSafeName}'...`
));
console.log(tr(`   Origem:  ${previewTarget}`, `   Source:  ${previewTarget}`));
console.log(tr(`   Destino: ${previewDest}`, `   Target:  ${previewDest}`));

const result = linkExternalProject({
    name: projectName,
    targetPath: targetPathRaw,
    rootDir: ROOT_DIR
});

if (!result.ok) {
    console.error(`\n❌ ${result.error}`);
    if (result.targetAbsolutePath && result.code === 'INVALID_TARGET_DIR') {
        console.error(`   ${result.targetAbsolutePath}\n`);
    } else if (result.destLinkPath && result.code === 'ALREADY_EXISTS') {
        console.error(`   ${result.destLinkPath}\n`);
    } else {
        console.error('');
    }
    process.exit(1);
}

console.log(tr('✅ Junção criada com sucesso!', '✅ Symlink/Junction created successfully!'));

const b = result.bootstrap;
if (b && (b.createdFiles.length > 0 || b.createdDirs.length > 0 || b.createdBridges.length > 0)) {
    console.log(tr(
        '\n📝 Metadados de governança inicializados na raiz do repositório:',
        '\n📝 Governance metadata initialized in repository root:'
    ));
    b.createdDirs.forEach(d => console.log(tr(`   + Diretório: ${d}`, `   + Directory: ${d}`)));
    b.createdFiles.forEach(f => console.log(tr(`   + Criado: ${f}`, `   + Created: ${f}`)));
    b.createdBridges.forEach(f => console.log(tr(`   + Criado: ${f} (Ponte de IA)`, `   + Created: ${f} (AI bridge)`)));
}

// Atualização automática do Snapshot do Dashboard
try {
    const { scanVault } = require('./scan-vault');
    const vault = scanVault(ROOT_DIR);
    const outputPath = path.resolve(__dirname, '../docs/brain-ui/vault-data.js');
    const jsContent = `// ═══════════════════════════════════════════════════\n// AI SECOND BRAIN — Dynamic Vault Snapshot\n// Auto-generated: ${new Date().toISOString()}\n// ═══════════════════════════════════════════════════\n\nwindow.VAULT_SNAPSHOT = ${JSON.stringify(vault, null, 2)};\n`;
    fs.writeFileSync(outputPath, jsContent, 'utf-8');
    console.log(tr(`📊 Snapshot do Dashboard atualizado com sucesso.`, `📊 Dashboard snapshot updated successfully.`));
} catch (_) {
    // silencioso
}

console.log(tr(`\n🎉 PROJETO CONECTADO COM SUCESSO!`, `\n🎉 PROJECT LINKED SUCCESSFULLY!`));
console.log(tr(
    `   Agora o AI Second Brain monitora e governa este repositório sem duplicar arquivos.`,
    `   AI Second Brain now monitors and governs this repository without duplicating files.`
));
console.log(tr(
    `   Inicie o servidor ('npm start') para ver o novo projeto no Dashboard.`,
    `   Start the server ('npm start') to view the linked project in the Dashboard.`
));
console.log(tr(`\n💡 Dica de Operação:`, `\n💡 Operation Tip:`));
console.log(tr(
    `   • Modo Cockpit (Recomendado): Mantenha o AI Second Brain aberto no editor e trabalhe via 'projects/${result.safeName}/'.`,
    `   • Cockpit Mode (Recommended): Keep AI Second Brain open in your editor and work via 'projects/${result.safeName}/'.`
));
console.log(tr(
    `   • Modo Standalone: Se abrir a pasta original isolada em outro editor, as pontes manterão as diretrizes ativas.\n`,
    `   • Standalone Mode: If you open the original folder in another editor, the bridges will keep governance active.\n`
));
