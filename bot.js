const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

let cachedGames = [];
let lastFetch = 0;

async function fetchSteamGames() {
  const now = Date.now();
  if (cachedGames.length > 0 && now - lastFetch < 3600000) return cachedGames;

  console.log("Fetching fresh games from Steam...");
  let all = [];
  for (let start = 0; start < 500; start += 50) {
    try {
      const p = new URLSearchParams({
        cc: "US", l: "english", clanAccountID: "41316928", clanAnnouncementGID: "3128313422564004283",
        flavor: "contenthub_newandtrending", start: String(start), count: "50",
        tabuniqueid: "8", sectionuniqueid: "13268", return_capsules: "true",
        strContentHubType: "freetoplay", bRequestFacetCounts: "true"
      });
      p.append("rgExcludedContentDescriptors[]", "3");
      p.append("rgExcludedContentDescriptors[]", "4");
      const res = await fetch("https://store.steampowered.com/saleaction/ajaxgetsaledynamicappquery?" + p.toString());
      const r = await res.json();
      if (!r.store_item_keys) break;
      all.push(...r.store_item_keys);
      if (!r.possible_has_more) break;
    } catch(e) { break; }
  }

  const ids = all.map(k => ({ appid: Number(k.split("_")[1]) }));
  const map = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const chunk = ids.slice(i, i + 50);
      const p2 = new URLSearchParams({
        input_json: JSON.stringify({
          ids: chunk,
          context: { language: "english", country_code: "US", steam_realm: 1 },
          data_request: { include_basic_info: true, include_price: true }
        })
      });
      const d2 = await (await fetch("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?" + p2.toString())).json();
      for (const item of d2.response?.store_items || []) {
        map.set(item.appid, item);
      }
    } catch(e) {}
  }

  const list = [];
  for (let i = 24; i < all.length; i++) {
    const id = Number(all[i].split("_")[1]);
    const item = map.get(id);
    if (!item) continue;
    const sup = item.categories?.supported_player_categoryids || [];
    list.push({
      appid: id,
      name: item.name,
      is_free: !!item.is_free,
      online_coop: sup.includes(9) || sup.includes(38),
      multiplayer: sup.includes(1) || sup.includes(36),
      header_image: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`,
      store_url: `https://store.steampowered.com/app/${id}`
    });
  }

  cachedGames = list;
  lastFetch = Date.now();
  return cachedGames;
}

// Pre-fetch games on startup so the first !spin is instant
fetchSteamGames().then(() => console.log("Initial Steam game cache loaded!"));

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}!`);
});

client.on('messageCreate', async message => {
  if (message.author.bot) return;

  const content = message.content.toLowerCase();
  if (content === '!spin' || content === '!steam' || content === '!roulette') {
    // Acknowledge immediately so Discord doesnt time out while fetching/filtering
    await message.channel.sendTyping();

    const games = await fetchSteamGames();
    const filtered = games.filter(g => g.is_free && g.online_coop);

    if (filtered.length === 0) {
      return message.reply("No games found matching Free to Play + Online Co-op!");
    }

    const randomGame = filtered[Math.floor(Math.random() * filtered.length)];

    const embed = new EmbedBuilder()
      .setColor(0x66c0f4)
      .setTitle(`🎲 Game Gambler: ${randomGame.name}`)
      .setURL(randomGame.store_url)
      .setImage(randomGame.header_image)
      .addFields(
        { name: '🏷️ Price', value: randomGame.is_free ? 'Free to Play' : 'Paid', inline: true },
        { name: '🤝 Co-op', value: randomGame.online_coop ? 'Online Co-op' : 'No', inline: true }
      )
      .setFooter({ text: 'Game Gambler • Requested by ' + message.author.username });

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setLabel('View on Steam')
          .setStyle(ButtonStyle.Link)
          .setURL(randomGame.store_url),
        new ButtonBuilder()
          .setCustomId('spin_again')
          .setLabel('🎲 Spin Again')
          .setStyle(ButtonStyle.Primary)
      );

    const sentMessage = await message.reply({ embeds: [embed], components: [row] });

    const collector = sentMessage.createMessageComponentCollector({ time: 60000 });

    collector.on('collect', async i => {
      if (i.customId === 'spin_again') {
        if (i.user.id !== message.author.id) {
          return i.reply({ content: 'Only the person who started the spin can roll again!', ephemeral: true });
        }
        const newGame = filtered[Math.floor(Math.random() * filtered.length)];
        const newEmbed = new EmbedBuilder()
          .setColor(0x66c0f4)
          .setTitle(`🎲 Game Gambler: ${newGame.name}`)
          .setURL(newGame.store_url)
          .setImage(newGame.header_image)
          .addFields(
            { name: '🏷️ Price', value: newGame.is_free ? 'Free to Play' : 'Paid', inline: true },
            { name: '🤝 Co-op', value: newGame.online_coop ? 'Online Co-op' : 'No', inline: true }
          )
          .setFooter({ text: 'Game Gambler • Requested by ' + message.author.username });

        await i.update({ embeds: [newEmbed], components: [row] });
      }
    });
  }
});

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error("ERROR: DISCORD_TOKEN environment variable is not set!");
  process.exit(1);
}

client.login(token);
