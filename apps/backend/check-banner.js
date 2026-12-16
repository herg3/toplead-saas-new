const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkBanner() {
  try {
    // 检查主题配置
    const theme = await prisma.themeConfig.findFirst({
      where: { id: 1 }
    });
    console.log('=== 主题配置 ===');
    console.log(JSON.stringify(theme, null, 2));
    
    // 检查业务板块
    const services = await prisma.serviceSection.findMany({
      where: { tenantId: 1 }
    });
    console.log('\n=== 主营业务板块 ===');
    console.log(JSON.stringify(services, null, 2));
    
  } catch (error) {
    console.error('错误:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkBanner();
