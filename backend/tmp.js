const prisma = require('./src/db/prisma');
(async () => {
  const groups = await prisma.chapter.groupBy({
    by: ['videoId'],
    _count: { id: true },
  });
  console.log(JSON.stringify(groups, null, 2));
  await prisma.$disconnect();
})();
