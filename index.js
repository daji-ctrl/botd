require('dotenv').config();
const {
    Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, StringSelectMenuBuilder
} = require('discord.js');

const TOKEN = process.env.TOKEN;
const PREFIX = '>';
const VERIFIED_ROLE_ID = process.env.VERIFIED_ROLE_ID;

// Kategorie ticketów
const CATEGORY_POMOC = '1404386359849914412';
const CATEGORY_KUPNO = '1404386359849914414';
const CATEGORY_WSPOLPRACA = '1404386359849914413';
const CATEGORY_ZAMKNIETE = '1404386359849914415';

const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

client.on('ready', () => {
    console.log(`✅ Bot zalogowany jako ${client.user.tag}`);
});

// --- Obsługa przycisków i menu ---
client.on('interactionCreate', async interaction => {

    // Weryfikacja
    if (interaction.isButton() && interaction.customId === 'verify_button') {
        const role = interaction.guild.roles.cache.get(VERIFIED_ROLE_ID);
        if (!role) return interaction.reply({ content: '❌ Rola weryfikacyjna nie istnieje!', ephemeral: true });
        if (interaction.member.roles.cache.has(role.id)) return interaction.reply({ content: 'Masz już rolę!', ephemeral: true });

        await interaction.member.roles.add(role);
        return interaction.reply({ content: '✅ Pomyślnie zweryfikowano!', ephemeral: true });
    }

    // Wybór kategorii ticketu
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_select') {
        const categoryMap = {
            pomoc: { name: 'Pomoc', id: CATEGORY_POMOC, emoji: '💻', color: '#00FFC8', description: 'Masz problem? Nasi specjaliści pomogą Ci w każdej kwestii.' },
            kupno: { name: 'Kupno', id: CATEGORY_KUPNO, emoji: '💰', color: '#FFD700', description: 'Chcesz coś kupić? Wybierz tę opcję i skontaktuj się z działem handlowym.' },
            wspolpraca: { name: 'Współpraca', id: CATEGORY_WSPOLPRACA, emoji: '🤝', color: '#FF69B4', description: 'Chcesz nawiązać współpracę? Nasz zespół odpowie jak najszybciej.' }
        };

        const ticketInfo = categoryMap[interaction.values[0]];
        const guild = interaction.guild;
        const userId = interaction.user.id;

        const existing = guild.channels.cache.find(c => c.name === `ticket-${userId}`);
        if (existing) return interaction.reply({ content: '❌ Masz już otwarty ticket!', ephemeral: true });

        const channel = await guild.channels.create({
            name: `ticket-${userId}`,
            type: 0,
            parent: ticketInfo.id,
            topic: `🎫 Ticket od ${interaction.user.tag} | Kategoria: ${ticketInfo.name}`,
            permissionOverwrites: [
                { id: guild.roles.everyone, deny: [PermissionsBitField.Flags.ViewChannel] },
                {
                    id: userId, allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.AttachFiles,
                        PermissionsBitField.Flags.ReadMessageHistory
                    ]
                },
            ]
        });

        const embed = new EmbedBuilder()
            .setColor(ticketInfo.color)
            .setTitle(`${ticketInfo.emoji} Ticket dla Ciebie`)
            .setDescription(`${ticketInfo.description}\n\n**Krok 1:** Opisz dokładnie swój problem.\n**Krok 2:** Poczekaj na odpowiedź supportu.\n**Krok 3:** Użyj przycisku do zamknięcia ticketa.`)
            .addFields(
                { name: '👤 Użytkownik', value: `<@${userId}>`, inline: true },
                { name: '📝 Kategoria', value: ticketInfo.name, inline: true },
                { name: '⏳ Status', value: 'Oczekuje na odpowiedź', inline: true }
            )
            .setFooter({ text: 'Ticket system - profesjonalne wsparcie' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('close_ticket')
                .setLabel('❌ Zamknij ticket')
                .setStyle(ButtonStyle.Danger)
        );

        await channel.send({ content: `<@${userId}>`, embeds: [embed], components: [row] });
        return interaction.reply({ content: `✅ Ticket utworzony: ${channel}`, ephemeral: true });
    }

    // Zamknięcie ticketa
    if (interaction.isButton() && interaction.customId === 'close_ticket') {
        await interaction.reply({ content: '🗑️ Zamykam ticket...', ephemeral: true });
        await interaction.channel.setParent(CATEGORY_ZAMKNIETE);

        const embed = new EmbedBuilder()
            .setColor('#FF5555')
            .setTitle('✅ Ticket został zamknięty')
            .setDescription('Możesz teraz usunąć ticket lub otworzyć ponownie.')
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('delete_ticket')
                .setLabel('🗑️ Usuń ticket')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('reopen_ticket')
                .setLabel('🔓 Otwórz ponownie')
                .setStyle(ButtonStyle.Primary)
        );

        return interaction.channel.send({ embeds: [embed], components: [row] });
    }

    if (interaction.isButton() && interaction.customId === 'delete_ticket') return interaction.channel.delete();
    if (interaction.isButton() && interaction.customId === 'reopen_ticket') {
        await interaction.channel.setParent(CATEGORY_POMOC);
        return interaction.reply({ content: '✅ Ticket został otwarty ponownie!', ephemeral: true });
    }
});

// --- Komendy ---
client.on('messageCreate', async message => {
    if (message.author.bot || !message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const cmd = args.shift().toLowerCase();

    // Menu ticketów
    if (cmd === 'ticket') {
        const embed = new EmbedBuilder()
            .setColor('#1abc9c')
            .setTitle('🎫 Centrum Pomocy')
            .setDescription('Wybierz typ zgłoszenia z menu poniżej:');

        const row = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_select')
                .setPlaceholder('Wybierz kategorię ticketu')
                .addOptions([
                    { label: 'Pomoc', value: 'pomoc', description: 'Masz problem? Wybierz tę kategorię.', emoji: '💻' },
                    { label: 'Kupno', value: 'kupno', description: 'Chcesz coś kupić? Skontaktuj się z nami.', emoji: '💰' },
                    { label: 'Współpraca', value: 'wspolpraca', description: 'Chcesz nawiązać współpracę?', emoji: '🤝' }
                ])
        );

        return message.channel.send({ embeds: [embed], components: [row] });
    }

    // Menu verify
    if (cmd === 'verify') {
        const embed = new EmbedBuilder()
            .setColor('#00FFC8')
            .setTitle('🔑 Weryfikacja')
            .setDescription('Kliknij przycisk, aby się zweryfikować:');

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('verify_button')
                .setLabel('✅ Zweryfikuj mnie')
                .setStyle(ButtonStyle.Success)
        );

        return message.channel.send({ embeds: [embed], components: [row] });
    }

    if (cmd === 'help') {
        const embed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle('📜 Komendy')
            .addFields(
                { name: '>ticket', value: '📝 Otwiera menu ticketów' },
                { name: '>verify', value: '✅ Wysyła przycisk weryfikacyjny' },
                { name: '>help', value: '📋 Pokazuje listę komend' }
            );
        return message.reply({ embeds: [embed] });
    }
});

client.login(TOKEN);
