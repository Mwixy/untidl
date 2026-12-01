// Forum channels, like Reddit: posts (text, pictures, a link) with a flair, voted up and down, sorted by Hot (votes
// and how new), New or Top; comments in threads (a reply to a reply), voted too.
// Posts and comments live in the channel's message file:
//   post  = { id, type: 'post', authorId, ts, title, content, attachments, link, flair, votes: { uid: 1|-1 }, lastActivity }
//   reply = { id, type: 'reply', postId, parentId (the comment it answers, or null), authorId, ts, content, attachments, votes }
// (answerId: from when forums were for homework questions; still kept, not shown)

module.exports = function forum(ctx) {
  const { D, store, fail, str, imageData, canAccess, audience, toUsers, R, safety, checkSendRate } = ctx;

  const score = (m) => Object.values(m.votes || {}).reduce((a, b) => a + b, 0);
  const FLAIRS = ['discussion', 'question', 'meme', 'news', 'showcase', 'help', 'guide', 'other'];
  // a forum's own flairs, made by whoever may manage its channels: c.flairs = [{ id, name, color }] (none: the
  // standard ones above)
  const flairIds = (c) => (Array.isArray(c.flairs) && c.flairs.length ? c.flairs.map((f) => f.id) : FLAIRS);
  const canFlairs = (uid, c) => R.has(D.servers[c.serverId], uid, 'manageChannels');
  // Hot, as Reddit: votes count on a log scale, and every 12 hours of age weigh as much as 10x the votes
  const hot = (p) => { const sc = score(p); return Math.sign(sc) * Math.log10(Math.max(1, Math.abs(sc))) + (p.ts - 1.7e12) / (12 * 3600e3); };
  const cleanLink = (v) => { const x = String(v || '').trim().slice(0, 500); return /^https?:\/\/[^\s"<>]+$/i.test(x) ? x : ''; };
  const list = (cid) => D.messages[cid] || [];

  function forumChannel(uid, cid) {
    const c = D.channels[cid];
    if (!canAccess(uid, c) || c.type !== 'forum') fail('Channel not found.');
    return c;
  }
  const canModerate = (uid, c) => R.has(D.servers[c.serverId], uid, 'manageMessages');
  const attachments = (arr, uid) => (Array.isArray(arr) ? arr : []).slice(0, 4).map((a) => ({
    url: imageData(a.url, 4 * 1024 * 1024, uid), name: str(a.name, 120) || 'image.png', w: Number(a.w) || 0, h: Number(a.h) || 0,
  }));
  const shape = (m, uid) => ({ ...m, score: score(m), myVote: m.votes?.[uid] || 0, votes: undefined });
  const notify = (c, postId) => toUsers(audience(c), 'forum', { channelId: c.id, postId });

  function canPost(uid, c, withFiles) {
    safety.checkNotMuted(uid);
    const s = D.servers[c.serverId];
    if (!R.hasIn(s, uid, c, 'sendMessages')) fail("You don't have permission to send messages in this channel.");
    if (withFiles && !R.hasIn(s, uid, c, 'attachFiles')) fail("You don't have permission to send images or GIFs in this channel.");
    checkSendRate(uid);
  }

  function attach(socket, on, uid) {
    on('forum:list', (d) => {
      const c = forumChannel(uid, d.channelId);
      const all = list(c.id);
      const replies = {};
      for (const m of all) if (m.type === 'reply') replies[m.postId] = (replies[m.postId] || 0) + 1;
      let posts = all.filter((m) => m.type === 'post').map((p) => ({
        id: p.id, authorId: p.authorId, ts: p.ts, title: p.title, snippet: p.content.slice(0, 300), image: p.attachments?.[0]?.url || null, images: p.attachments?.length || 0,
        link: p.link || '', flair: p.flair || '', score: score(p), myVote: p.votes?.[uid] || 0, replies: replies[p.id] || 0, lastActivity: p.lastActivity || p.ts, hot: hot(p),
      }));
      if (d.flair && flairIds(c).includes(d.flair)) posts = posts.filter((p) => p.flair === d.flair);
      // Top: of today, this week, this month, or all time
      const since = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 }[d.range];
      if (d.sort === 'top' && since) posts = posts.filter((p) => Date.now() - p.ts < since);
      if (d.sort === 'top') posts.sort((a, b) => b.score - a.score || b.ts - a.ts);
      else if (d.sort === 'new') posts.sort((a, b) => b.ts - a.ts);
      else posts.sort((a, b) => b.hot - a.hot);
      for (const p of posts) delete p.hot;
      return { posts: posts.slice(0, 200), flairs: c.flairs?.length ? c.flairs : null, canFlairs: canFlairs(uid, c) };
    });
    on('forum:get', (d) => {
      const c = forumChannel(uid, d.channelId);
      const post = list(c.id).find((m) => m.id === d.postId && m.type === 'post');
      if (!post) fail('This post was deleted.');
      // (every comment; the page puts them in threads by parentId, Best or New first)
      const replies = list(c.id).filter((m) => m.type === 'reply' && m.postId === post.id).sort((a, b) => score(b) - score(a) || a.ts - b.ts);
      return { post: shape(post, uid), replies: replies.map((r) => shape(r, uid)), canModerate: canModerate(uid, c), flairs: c.flairs?.length ? c.flairs : null };
    });
    on('forum:post', (d) => {
      const c = forumChannel(uid, d.channelId);
      const title = str(d.title, 150);
      const content = typeof d.content === 'string' ? d.content.slice(0, 4000).trim() : '';
      if (!title) fail('Please add a title.');
      canPost(uid, c, Array.isArray(d.attachments) && d.attachments.length);
      const link = cleanLink(d.link), flair = flairIds(c).includes(d.flair) ? d.flair : '';
      const post = { id: store.id(), channelId: c.id, type: 'post', authorId: uid, ts: Date.now(), title, content, attachments: attachments(d.attachments, uid), ...(link ? { link } : {}), ...(flair ? { flair } : {}), votes: { [uid]: 1 }, answerId: null, lastActivity: Date.now() };
      (D.messages[c.id] ||= []).push(post);
      store.save(c.id);
      notify(c, post.id);
      return { postId: post.id };
    });
    on('forum:reply', (d) => {
      const c = forumChannel(uid, d.channelId);
      const post = list(c.id).find((m) => m.id === d.postId && m.type === 'post');
      if (!post) fail('This post was deleted.');
      const content = typeof d.content === 'string' ? d.content.slice(0, 4000).trim() : '';
      if (!content && !(Array.isArray(d.attachments) && d.attachments.length)) fail('Message is empty.');
      canPost(uid, c, Array.isArray(d.attachments) && d.attachments.length);
      // (a reply to another comment of this post, or to the post itself)
      const parent = d.parentId ? list(c.id).find((m) => m.id === d.parentId && m.type === 'reply' && m.postId === post.id) : null;
      if (d.parentId && !parent) fail('That comment was deleted.');
      const reply = { id: store.id(), channelId: c.id, type: 'reply', postId: post.id, parentId: parent ? parent.id : null, authorId: uid, ts: Date.now(), content, attachments: attachments(d.attachments, uid), votes: { [uid]: 1 } };
      D.messages[c.id].push(reply);
      post.lastActivity = Date.now();
      store.save(c.id);
      notify(c, post.id);
      return { replyId: reply.id };
    });
    on('forum:vote', (d) => {
      const c = forumChannel(uid, d.channelId);
      const m = list(c.id).find((x) => x.id === d.id && (x.type === 'post' || x.type === 'reply'));
      if (!m) fail('This post was deleted.');
      m.votes ||= {};
      const v = Math.sign(Number(d.value) || 0);
      if (v) m.votes[uid] = v;
      else delete m.votes[uid];
      store.save(c.id);
      notify(c, m.type === 'post' ? m.id : m.postId);
      return { score: score(m), myVote: v };
    });
    on('forum:answer', (d) => {
      const c = forumChannel(uid, d.channelId);
      const post = list(c.id).find((m) => m.id === d.postId && m.type === 'post');
      if (!post) fail('This post was deleted.');
      if (post.authorId !== uid && !canModerate(uid, c)) fail('Only the person who asked can mark the answer.');
      const reply = d.replyId ? list(c.id).find((m) => m.id === d.replyId && m.type === 'reply' && m.postId === post.id) : null;
      if (d.replyId && !reply) fail('This reply was deleted.');
      post.answerId = reply ? reply.id : null;
      store.save(c.id);
      notify(c, post.id);
    });
    // the forum's own flairs (empty list: back to the standard ones)
    on('forum:flairs', (d) => {
      const c = forumChannel(uid, d.channelId);
      if (!canFlairs(uid, c)) fail("You don't have permission to do that.");
      const seen = new Set();
      const list = (Array.isArray(d.flairs) ? d.flairs : []).slice(0, 25).map((f) => {
        const name = str(f?.name, 24);
        if (!name) return null;
        let id = /^[a-z0-9]{1,16}$/.test(f.id || '') ? f.id : 'f' + Math.random().toString(36).slice(2, 9);
        if (seen.has(id)) id = 'f' + Math.random().toString(36).slice(2, 9);
        seen.add(id);
        return { id, name, color: /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '#5865f2' };
      }).filter(Boolean);
      if (list.length) c.flairs = list; else delete c.flairs;
      store.save();
      notify(c, null);
      return { flairs: c.flairs || null };
    });
    on('forum:delete', (d) => {
      const c = forumChannel(uid, d.channelId);
      const m = list(c.id).find((x) => x.id === d.id && (x.type === 'post' || x.type === 'reply'));
      if (!m) fail('This post was deleted.');
      if (m.authorId !== uid && !canModerate(uid, c)) fail('Cannot delete that message.');
      if (m.type === 'post') D.messages[c.id] = list(c.id).filter((x) => x.id !== m.id && x.postId !== m.id);
      else if (list(c.id).some((x) => x.type === 'reply' && x.parentId === m.id)) {
        // (others answered it: it stays as "[deleted]" so the thread under it keeps its place)
        m.deleted = true; m.content = ''; m.attachments = [];
      } else {
        D.messages[c.id] = list(c.id).filter((x) => x.id !== m.id);
        const post = list(c.id).find((x) => x.id === m.postId);
        if (post?.answerId === m.id) post.answerId = null;
      }
      store.save(c.id);
      notify(c, m.type === 'post' ? m.id : m.postId);
    });
  }
  return { attach, FLAIRS };
};
