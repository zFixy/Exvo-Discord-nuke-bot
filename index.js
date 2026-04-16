const { Client, GatewayIntentBits, Events } = require('discord.js');
const readline = require('readline');

// ASCII art "EXVO"
const banner = `
███████╗██╗  ██╗██╗   ██╗ ██████╗ 
██╔════╝╚██╗██╔╝██║   ██║██╔═══██╗
█████╗   ╚███╔╝ ██║   ██║██║   ██║
██╔══╝   ██╔██╗ ╚██╗ ██╔╝██║   ██║
███████╗██╔╝ ██╗ ╚████╔╝ ╚██████╔╝
╚══════╝╚═╝  ╚═╝  ╚═══╝   ╚═════╝ 
`;

// Colors for dark purple theme
const darkPurple = '\x1b[38;5;55m';
const lightPurple = '\x1b[38;5;141m';
const yellow = '\x1b[33m';
const cyan = '\x1b[36m';
const red = '\x1b[31m';
const green = '\x1b[32m';
const reset = '\x1b[0m';

let client;
let rl;

function askQuestion(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

// Helper: Convert HSL to Hex (for rainbow effect)
function hslToHex(h, s, l) {
    l /= 100;
    const a = s * Math.min(l, 1 - l) / 100;
    const f = n => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

// Select guild from list
async function selectGuild() {
    const guilds = client.guilds.cache;
    if (guilds.size === 0) {
        console.log(red + 'Bot is not in any server.' + reset);
        return null;
    }

    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(cyan + '=== Select Server ===' + reset);
    
    const guildArray = Array.from(guilds.values());
    guildArray.forEach((guild, index) => {
        console.log(`${index + 1}) ${guild.name} (ID: ${guild.id})`);
    });

    const choice = await askQuestion(yellow + 'Enter server number: ' + reset);
    const index = parseInt(choice) - 1;
    if (isNaN(index) || index < 0 || index >= guildArray.length) {
        console.log(red + 'Invalid selection.' + reset);
        await waitForEnter();
        return null;
    }
    return guildArray[index];
}

function showMenu() {
    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(lightPurple + '=== EXVO Bot Menu ===' + reset);
    console.log('1) 📋 Show server roles');
    console.log('2) 🏓 Ping bot');
    console.log('3) 🛠️  Create roles (rainbow)');
    console.log('4) 🗑️  Delete all roles');
    console.log('0) 🚪 Exit');
    console.log('');
}

async function handleChoice(choice) {
    switch (choice.trim()) {
        case '1':
            await showRoles();
            break;
        case '2':
            await pingBot();
            break;
        case '3':
            await createRoles();
            break;
        case '4':
            await deleteAllRoles();
            break;
        case '0':
            console.log(yellow + 'Shutting down bot...' + reset);
            await client.destroy();
            process.exit(0);
            break;
        default:
            console.log(red + 'Invalid choice!' + reset);
    }
}

// Function 1: Show server roles
async function showRoles() {
    const guild = await selectGuild();
    if (!guild) return;

    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(cyan + `=== Roles on ${guild.name} ===` + reset);

    const roles = guild.roles.cache.sort((a, b) => b.position - a.position);
    roles.forEach(role => {
        if (role.name === '@everyone') return;
        console.log(`${role.name} (ID: ${role.id}) - Color: ${role.hexColor}`);
    });

    console.log('');
    await waitForEnter();
}

// Function 2: Ping bot
async function pingBot() {
    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(cyan + '=== Ping ===' + reset);
    console.log(green + `Pong! Latency: ${client.ws.ping}ms` + reset);
    console.log('');
    await waitForEnter();
}

// Function 3: Create roles with rainbow colors
async function createRoles() {
    const guild = await selectGuild();
    if (!guild) return;

    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(cyan + `=== Create Roles on ${guild.name} ===` + reset);

    // Check bot permissions
    const botMember = await guild.members.fetchMe();
    if (!botMember.permissions.has('ManageRoles')) {
        console.log(red + '❌ Bot does not have "Manage Roles" permission!' + reset);
        await waitForEnter();
        return;
    }

    // Get role count
    const countInput = await askQuestion(yellow + 'How many roles to create? ' + reset);
    const count = parseInt(countInput);
    if (isNaN(count) || count <= 0) {
        console.log(red + '❌ Please enter a valid positive number.' + reset);
        await waitForEnter();
        return;
    }

    // Get base name
    const baseName = await askQuestion(yellow + 'Base role name (without " - EXVO"): ' + reset);
    if (!baseName.trim()) {
        console.log(red + '❌ Role name cannot be empty.' + reset);
        await waitForEnter();
        return;
    }

    const finalBaseName = baseName.trim();
    console.log(cyan + `\nCreating ${count} roles with name "${finalBaseName} - EXVO" and rainbow colors...` + reset);

    let created = 0;
    for (let i = 0; i < count; i++) {
        try {
            // Generate rainbow color: hue cycles through 0-360 based on index
            const hue = (i * (360 / count)) % 360;
            const color = hslToHex(hue, 100, 50); // full saturation, medium lightness
            
            // Build name: add number if more than one
            let roleName = `${finalBaseName} - EXVO`;
            if (count > 1) {
                roleName = `${finalBaseName} (${i+1}) - EXVO`;
            }
            
            await guild.roles.create({
                name: roleName,
                color: color,
                reason: 'EXVO Bot - mass role creation (rainbow)'
            });
            created++;
            process.stdout.write(green + `\rCreated ${created}/${count} roles...` + reset);
            
            // Delay to avoid rate limits
            await new Promise(resolve => setTimeout(resolve, 600));
        } catch (err) {
            console.log(red + `\n❌ Failed to create role #${i+1}: ${err.message}` + reset);
        }
    }

    console.log('\n' + green + `✅ Successfully created ${created} roles!` + reset);
    await waitForEnter();
}

// Function 4: Delete all roles (except @everyone and roles above bot)
async function deleteAllRoles() {
    const guild = await selectGuild();
    if (!guild) return;

    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(cyan + `=== Delete All Roles on ${guild.name} ===` + reset);
    console.log(red + '⚠️  WARNING: This will delete ALL roles except @everyone and roles higher than the bot.' + reset);
    
    const confirmation = await askQuestion(yellow + 'Are you sure? Type "YES" to confirm: ' + reset);
    if (confirmation !== 'YES') {
        console.log(red + 'Cancelled.' + reset);
        await waitForEnter();
        return;
    }

    // Check permissions
    const botMember = await guild.members.fetchMe();
    if (!botMember.permissions.has('ManageRoles')) {
        console.log(red + '❌ Bot does not have "Manage Roles" permission!' + reset);
        await waitForEnter();
        return;
    }

    // Get deletable roles (below bot's highest role, not @everyone, not managed)
    const botHighestRole = botMember.roles.highest;
    const rolesToDelete = guild.roles.cache.filter(role => 
        role.name !== '@everyone' &&
        role.position < botHighestRole.position &&
        !role.managed // can't delete managed roles (bot roles, integration roles)
    );

    if (rolesToDelete.size === 0) {
        console.log(yellow + 'No deletable roles found.' + reset);
        await waitForEnter();
        return;
    }

    console.log(cyan + `Deleting ${rolesToDelete.size} roles...` + reset);
    
    let deleted = 0;
    for (const role of rolesToDelete.values()) {
        try {
            await role.delete('EXVO Bot - delete all roles');
            deleted++;
            process.stdout.write(green + `\rDeleted ${deleted}/${rolesToDelete.size} roles...` + reset);
            await new Promise(resolve => setTimeout(resolve, 600)); // rate limit delay
        } catch (err) {
            console.log(red + `\n❌ Failed to delete role ${role.name}: ${err.message}` + reset);
        }
    }

    console.log('\n' + green + `✅ Successfully deleted ${deleted} roles!` + reset);
    await waitForEnter();
}

async function waitForEnter() {
    await askQuestion(yellow + '\nPress Enter to return to menu...' + reset);
}

async function mainLoop() {
    while (true) {
        showMenu();
        const choice = await askQuestion(yellow + 'Enter your choice: ' + reset);
        await handleChoice(choice);
    }
}

async function startBot() {
    console.clear();
    console.log(darkPurple + banner + reset);
    console.log(lightPurple + 'Welcome to EXVO bot launcher!\n' + reset);

    rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const token = await askQuestion(yellow + 'Bot token: ' + reset);

    if (!token || token.trim() === '') {
        console.error(red + '❌ Token cannot be empty!' + reset);
        process.exit(1);
    }

    console.log('\n' + cyan + '⏳ Connecting bot...' + reset);

    client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent
        ]
    });

    client.once(Events.ClientReady, async () => {
        console.log(green + `✅ Bot is online as ${client.user.tag}!` + reset);
        setTimeout(() => mainLoop(), 500);
    });

    client.on('messageCreate', message => {
        if (message.content === '!ping') {
            message.reply('Pong!');
        }
    });

    client.login(token.trim()).catch(err => {
        console.error(red + '❌ Login failed. Check your token.' + reset);
        console.error(err.message);
        process.exit(1);
    });
}

startBot();