const prisma = require('./src/db/prisma');
(async () => {
  const video = await prisma.video.findFirst({ orderBy: { createdAt: 'desc' } });
  if (!video) {
    console.log('no video');
    return;
  }
  const chapters = await prisma.chapter.count({ where: { videoId: video.id } });
  console.log(JSON.stringify({ videoId: video.id, chapterCount: chapters }, null, 2));
  await prisma.$disconnect();
})();
