<template>
  <div class="page-container mall-page">
    <div class="page-header">
      <div>
        <h3 class="page-title">商城中心</h3>
        <p class="page-desc">管理商城设置、商品资料和订单发货。</p>
      </div>
    </div>

    <div class="hero card" :style="heroStyle">
      <div>
        <div class="hero-kicker">Mall Workspace</div>
        <h4>{{ mallData.theme.storeName || 'TOPLEAD' }}</h4>
        <p>{{ mallEnabledText }}</p>
      </div>
      <div class="hero-stats">
        <el-tag :type="mallData.mallEnabled ? 'success' : 'info'" effect="dark">
          {{ mallData.mallEnabled ? '商城已开启' : '商城未开启' }}
        </el-tag>
        <div>分类 {{ categoryList.length }}</div>
        <div>商品 {{ productList.length }}</div>
        <div>订单 {{ orderList.length }}</div>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="商城设置" name="settings">
        <section class="card">
          <div class="section-head">
            <h4>基础设置</h4>
            <el-button type="primary" :loading="savingSettings" @click="saveSettings">保存设置</el-button>
          </div>
          <el-alert
            v-if="!mallData.mallEnabled"
            type="warning"
            :closable="false"
            title="平台端尚未开启商城，但可以提前准备配置与商品。"
            style="margin-bottom: 16px;"
          />
          <el-form label-position="top" :model="settingsForm" class="grid-2">
            <el-form-item label="支持快递发货"><el-switch v-model="settingsForm.supportExpress" /></el-form-item>
            <el-form-item label="自动确认收货天数"><el-input-number v-model="settingsForm.autoConfirmDays" :min="1" :max="30" /></el-form-item>
            <el-form-item label="下单须知" class="full"><el-input v-model="settingsForm.orderNotice" type="textarea" :rows="4" maxlength="500" show-word-limit /></el-form-item>
            <el-form-item label="售后说明" class="full"><el-input v-model="settingsForm.afterSalePolicy" type="textarea" :rows="4" maxlength="500" show-word-limit /></el-form-item>
          </el-form>
        </section>
      </el-tab-pane>

      <el-tab-pane label="分类管理" name="categories">
        <section class="card">
          <div class="section-head">
            <h4>商品分类</h4>
            <el-button type="primary" @click="openCategoryDialog()">新增分类</el-button>
          </div>
          <el-table :data="categoryList" v-loading="categoryLoading" stripe>
            <el-table-column label="分类名称" prop="name" min-width="180" />
            <el-table-column label="排序" prop="sortOrder" width="100" />
            <el-table-column label="状态" width="120">
              <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '上架' : '下架' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="180" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openCategoryDialog(row)">编辑</el-button>
                <el-button type="danger" link @click="removeCategory(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane label="商品管理" name="products">
        <section class="card">
          <div class="section-head wrap">
            <div class="filters">
              <el-select v-model="productFilters.categoryId" clearable placeholder="全部分类" style="width: 180px;">
                <el-option v-for="item in categoryList" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
              <el-select v-model="productFilters.status" clearable placeholder="全部状态" style="width: 160px;">
                <el-option label="上架" :value="1" />
                <el-option label="下架" :value="0" />
              </el-select>
              <el-input v-model="productFilters.keyword" clearable placeholder="搜索商品名称" style="width: 240px;" @keyup.enter="loadProducts" />
              <el-button @click="loadProducts">查询</el-button>
            </div>
            <el-button type="primary" @click="openProductDialog()">新增商品</el-button>
          </div>
          <el-table :data="productList" v-loading="productLoading" stripe>
            <el-table-column label="封面" width="110">
              <template #default="{ row }">
                <el-image v-if="row.cover" :src="getProductCoverUrl(row)" :preview-src-list="[getProductCoverUrl(row)]" fit="cover" style="width:72px;height:72px;border-radius:12px;" />
                <div v-else class="cover-empty">暂无</div>
              </template>
            </el-table-column>
            <el-table-column label="商品信息" min-width="240">
              <template #default="{ row }">
                <div class="strong">{{ row.name }}</div>
                <div class="sub">{{ row.subtitle || '未填写副标题' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="分类" width="140"><template #default="{ row }">{{ row.category?.name || '未分类' }}</template></el-table-column>
            <el-table-column label="价格" width="120"><template #default="{ row }">￥{{ formatMoney(row.price) }}</template></el-table-column>
            <el-table-column label="库存" prop="stock" width="100" />
            <el-table-column label="销量" prop="sales" width="100" />
            <el-table-column label="状态" width="120">
              <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '上架' : '下架' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="180" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openProductDialog(row)">编辑</el-button>
                <el-button type="danger" link @click="removeProduct(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane label="订单管理" name="orders">
        <section class="card">
          <div class="section-head wrap">
            <div class="filters">
              <el-select v-model="orderFilters.status" clearable placeholder="全部状态" style="width: 180px;">
                <el-option label="待支付" value="PENDING_PAYMENT" />
                <el-option label="已支付" value="PAID" />
                <el-option label="已关闭" value="CLOSED" />
                <el-option label="已发货" value="SHIPPED" />
                <el-option label="已完成" value="COMPLETED" />
              </el-select>
              <el-input v-model="orderFilters.keyword" clearable placeholder="订单号 / 用户 / 手机 / 商品" style="width: 280px;" @keyup.enter="loadOrders" />
              <el-button @click="loadOrders">查询</el-button>
            </div>
            <el-tag type="info">待支付可关闭，已支付可发货</el-tag>
          </div>
          <el-table :data="orderList" v-loading="orderLoading" stripe>
            <el-table-column label="订单号" min-width="200">
              <template #default="{ row }"><div class="strong">{{ row.orderNo }}</div><div class="sub">{{ formatDateTime(row.createdAt) }}</div></template>
            </el-table-column>
            <el-table-column label="买家" min-width="180">
              <template #default="{ row }"><div class="strong">{{ row.user?.nickname || row.address?.receiverName || '-' }}</div><div class="sub">{{ row.user?.phone || row.address?.phone || '-' }}</div></template>
            </el-table-column>
            <el-table-column label="商品" min-width="220">
              <template #default="{ row }"><div class="strong">{{ row.items[0]?.productName || '-' }}</div><div class="sub">{{ row.items.length > 1 ? `共 ${row.items.length} 件商品` : (row.items[0]?.skuName || '-') }}</div></template>
            </el-table-column>
            <el-table-column label="应付金额" width="120"><template #default="{ row }">￥{{ formatMoney(row.payAmount) }}</template></el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="{ row }"><el-tag :type="statusTagMap[row.status] || 'info'">{{ statusTextMap[row.status] || row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column label="物流" min-width="180">
              <template #default="{ row }"><span v-if="row.shipment">{{ row.shipment.company }} / {{ row.shipment.trackingNo }}</span><span v-else class="sub">未发货</span></template>
            </el-table-column>
            <el-table-column label="操作" width="220" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openOrderDetail(row)">详情</el-button>
                <el-button v-if="row.status === 'PAID'" type="success" link @click="openShipDialog(row)">发货</el-button>
                <el-button v-if="row.status === 'PENDING_PAYMENT'" type="danger" link @click="closeOrder(row)">关闭</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane label="积分兑换" name="redeem">
        <section class="card">
          <div class="section-head wrap">
            <div>
              <h4>积分兑换规则</h4>
              <div class="sub">用户可用积分兑换商城优惠券</div>
            </div>
            <el-button type="primary" @click="openRedeemDialog()">新增规则</el-button>
          </div>
          <el-table :data="redeemRuleList" v-loading="redeemLoading" stripe>
            <el-table-column label="规则名称" min-width="180" prop="name" />
            <el-table-column label="所需积分" width="120">
              <template #default="{ row }">{{ row.triggerValue }}</template>
            </el-table-column>
            <el-table-column label="优惠内容" min-width="180">
              <template #default="{ row }">{{ formatRedeemBenefit(row) }}</template>
            </el-table-column>
            <el-table-column label="门槛" width="140">
              <template #default="{ row }">{{ Number(row.minOrderAmount || 0) > 0 ? `满￥${formatMoney(row.minOrderAmount)}` : '无门槛' }}</template>
            </el-table-column>
            <el-table-column label="有效期" width="120">
              <template #default="{ row }">{{ row.validDays }} 天</template>
            </el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="{ row }">
                <el-switch :model-value="!!row.isEnabled" @change="toggleRedeemRule(row)" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="180" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openRedeemDialog(row)">编辑</el-button>
                <el-button type="danger" link @click="removeRedeemRule(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane label="评论管理" name="reviews">
        <section class="card">
          <div class="section-head wrap">
            <div class="filters">
              <el-select v-model="reviewFilters.status" clearable placeholder="全部状态" style="width: 180px;">
                <el-option label="待审核" :value="0" />
                <el-option label="已通过" :value="1" />
                <el-option label="已驳回" :value="2" />
              </el-select>
              <el-input v-model="reviewFilters.keyword" clearable placeholder="商品 / 用户 / 订单 / 内容" style="width: 280px;" @keyup.enter="loadReviews" />
              <el-button @click="loadReviews">查询</el-button>
            </div>
          </div>
          <el-table :data="reviewList" v-loading="reviewLoading" stripe>
            <el-table-column label="商品" min-width="220">
              <template #default="{ row }">
                <div class="strong">{{ row.product?.name || '-' }}</div>
                <div class="sub">{{ row.skuName || '-' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="用户" width="140">
              <template #default="{ row }">{{ row.user?.nickname || '-' }}</template>
            </el-table-column>
            <el-table-column label="评分" width="100">
              <template #default="{ row }">{{ row.rating }} / 5</template>
            </el-table-column>
            <el-table-column label="评价内容" min-width="260">
              <template #default="{ row }">
                <div class="strong">{{ row.content }}</div>
                <div class="sub" v-if="row.reply">回复：{{ row.reply }}</div>
                <div class="sub" v-else-if="row.rejectReason">驳回：{{ row.rejectReason }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="{ row }"><el-tag :type="reviewStatusTagMap[row.status] || 'info'">{{ reviewStatusTextMap[row.status] || row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="220" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status === 0" type="success" link @click="approveReview(row)">通过</el-button>
                <el-button v-if="row.status === 0" type="danger" link @click="rejectReview(row)">驳回</el-button>
                <el-button v-if="row.status === 1" type="primary" link @click="replyReview(row)">回复</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="categoryDialogVisible" :title="editingCategoryId ? '编辑分类' : '新增分类'" width="480px" destroy-on-close>
      <el-form :model="categoryForm" label-position="top">
        <el-form-item label="分类名称" required><el-input v-model="categoryForm.name" maxlength="50" placeholder="例如：训练装备、会员权益" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="categoryForm.sortOrder" :min="0" :max="999" /></el-form-item>
        <el-form-item label="状态"><el-radio-group v-model="categoryForm.status"><el-radio :value="1">上架</el-radio><el-radio :value="0">下架</el-radio></el-radio-group></el-form-item>
      </el-form>
      <template #footer><el-button @click="categoryDialogVisible = false">取消</el-button><el-button type="primary" :loading="categorySubmitting" @click="submitCategory">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="productDialogVisible" :title="editingProductId ? '编辑商品' : '新增商品'" width="760px" destroy-on-close>
      <el-form :model="productForm" label-position="top">
        <div class="grid-2">
          <el-form-item label="商品名称" required><el-input v-model="productForm.name" maxlength="100" /></el-form-item>
          <el-form-item label="所属分类"><el-select v-model="productForm.categoryId" clearable placeholder="未分类"><el-option v-for="item in categoryList" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item>
          <el-form-item label="商品类型"><el-radio-group v-model="productForm.type"><el-radio value="PHYSICAL">实物商品</el-radio><el-radio value="VIRTUAL">虚拟权益</el-radio></el-radio-group></el-form-item>
          <el-form-item label="状态"><el-radio-group v-model="productForm.status"><el-radio :value="1">上架</el-radio><el-radio :value="0">下架</el-radio></el-radio-group></el-form-item>
          <el-form-item label="现价" required><el-input-number v-model="productForm.price" :min="0" :precision="2" :step="1" style="width:100%;" /></el-form-item>
          <el-form-item label="原价"><el-input-number v-model="productForm.marketPrice" :min="0" :precision="2" :step="1" style="width:100%;" /></el-form-item>
          <el-form-item label="库存" required><el-input-number v-model="productForm.stock" :min="0" style="width:100%;" /></el-form-item>
          <el-form-item label="排序"><el-input-number v-model="productForm.sortOrder" :min="0" :max="999" style="width:100%;" /></el-form-item>
        </div>
        <el-form-item label="副标题"><el-input v-model="productForm.subtitle" maxlength="255" /></el-form-item>
        <el-form-item label="商品封面">
          <el-upload action="#" :auto-upload="false" :show-file-list="false" :on-change="handleProductCoverChange" accept="image/*">
            <div v-if="productCoverPreviewUrl" class="cover-preview"><img :src="productCoverPreviewUrl" alt="cover" /></div>
            <div v-else class="cover-placeholder">上传封面</div>
          </el-upload>
        </el-form-item>
        <el-form-item label="商品图库"><el-input v-model="productForm.imagesText" type="textarea" :rows="4" placeholder="每行一个图片 URL；不填默认使用封面图" /></el-form-item>
        <div class="grid-2">
          <el-form-item label="销量"><el-input-number v-model="productForm.sales" :min="0" style="width:100%;" /></el-form-item>
          <el-form-item label="重量(kg)"><el-input-number v-model="productForm.weight" :min="0" :precision="2" :step="0.1" style="width:100%;" /></el-form-item>
        </div>
        <el-form-item label="商品详情"><el-input v-model="productForm.detail" type="textarea" :rows="6" maxlength="2000" show-word-limit /></el-form-item>
      </el-form>
      <template #footer><el-button @click="productDialogVisible = false">取消</el-button><el-button type="primary" :loading="productSubmitting" @click="submitProduct">保存商品</el-button></template>
    </el-dialog>

    <el-dialog v-model="redeemDialogVisible" :title="editingRedeemRuleId ? '编辑兑换规则' : '新增兑换规则'" width="620px" destroy-on-close>
      <el-form :model="redeemRuleForm" label-position="top">
        <div class="grid-2">
          <el-form-item label="规则名称" required><el-input v-model="redeemRuleForm.name" maxlength="100" /></el-form-item>
          <el-form-item label="所需积分" required><el-input-number v-model="redeemRuleForm.triggerValue" :min="1" style="width:100%;" /></el-form-item>
          <el-form-item label="优惠券类型" required>
            <el-select v-model="redeemRuleForm.couponType">
              <el-option label="满减券" value="cash_off" />
              <el-option label="折扣券" value="discount" />
            </el-select>
          </el-form-item>
          <el-form-item label="优惠值" required><el-input-number v-model="redeemRuleForm.couponValue" :min="0.1" :precision="2" style="width:100%;" /></el-form-item>
          <el-form-item label="使用门槛"><el-input-number v-model="redeemRuleForm.minOrderAmount" :min="0" :precision="2" style="width:100%;" /></el-form-item>
          <el-form-item label="有效期(天)" required><el-input-number v-model="redeemRuleForm.validDays" :min="1" :max="365" style="width:100%;" /></el-form-item>
        </div>
        <el-form-item label="规则说明"><el-input v-model="redeemRuleForm.description" type="textarea" :rows="3" maxlength="255" show-word-limit /></el-form-item>
        <el-form-item label="启用状态"><el-switch v-model="redeemRuleForm.isEnabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="redeemDialogVisible = false">取消</el-button><el-button type="primary" :loading="redeemSubmitting" @click="submitRedeemRule">保存规则</el-button></template>
    </el-dialog>

    <el-dialog v-model="shipDialogVisible" title="订单发货" width="520px" destroy-on-close>
      <el-form :model="shipForm" label-position="top">
        <el-form-item label="物流公司" required><el-input v-model="shipForm.company" maxlength="100" placeholder="例如：顺丰、圆通" /></el-form-item>
        <el-form-item label="运单号" required><el-input v-model="shipForm.trackingNo" maxlength="100" /></el-form-item>
        <el-form-item label="发货备注"><el-input v-model="shipForm.remark" maxlength="255" placeholder="可选" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="shipDialogVisible = false">取消</el-button><el-button type="primary" :loading="shipSubmitting" @click="submitShip">确认发货</el-button></template>
    </el-dialog>

    <el-drawer v-model="orderDetailVisible" title="订单详情" size="720px" destroy-on-close>
      <template v-if="currentOrder">
        <div class="detail">
          <div class="detail-block">
            <div class="strong">订单信息</div>
            <el-descriptions :column="2" border>
              <el-descriptions-item label="订单号">{{ currentOrder.orderNo }}</el-descriptions-item>
              <el-descriptions-item label="状态"><el-tag :type="statusTagMap[currentOrder.status] || 'info'">{{ statusTextMap[currentOrder.status] || currentOrder.status }}</el-tag></el-descriptions-item>
              <el-descriptions-item label="买家">{{ currentOrder.user?.nickname || currentOrder.address?.receiverName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="手机号">{{ currentOrder.user?.phone || currentOrder.address?.phone || '-' }}</el-descriptions-item>
              <el-descriptions-item label="支付方式">{{ currentOrder.paymentMethod || '-' }}</el-descriptions-item>
              <el-descriptions-item label="支付单号">{{ currentOrder.paymentNo || '-' }}</el-descriptions-item>
              <el-descriptions-item label="下单时间">{{ formatDateTime(currentOrder.createdAt) }}</el-descriptions-item>
              <el-descriptions-item label="支付时间">{{ formatDateTime(currentOrder.paidAt) }}</el-descriptions-item>
            </el-descriptions>
          </div>
          <div class="detail-block">
            <div class="strong">收货信息</div>
            <div class="detail-card">{{ currentOrder.address?.receiverName || '-' }} {{ currentOrder.address?.phone || '' }}<br />{{ formatAddress(currentOrder.address) }}</div>
          </div>
          <div class="detail-block" v-if="currentOrder.shipment">
            <div class="strong">物流信息</div>
            <div class="detail-card">{{ currentOrder.shipment.company }} / {{ currentOrder.shipment.trackingNo }}<br />{{ currentOrder.shipment.remark || '无备注' }}<br />{{ formatDateTime(currentOrder.shipment.shippedAt) }}</div>
          </div>
          <div class="detail-block">
            <div class="strong">商品明细</div>
            <el-table :data="currentOrder.items" stripe>
              <el-table-column label="商品" min-width="220"><template #default="{ row }"><div class="strong">{{ row.productName }}</div><div class="sub">{{ row.skuName }}</div></template></el-table-column>
              <el-table-column label="单价" width="100"><template #default="{ row }">￥{{ formatMoney(row.price) }}</template></el-table-column>
              <el-table-column label="数量" prop="quantity" width="80" />
              <el-table-column label="小计" width="120"><template #default="{ row }">￥{{ formatMoney(row.totalAmount) }}</template></el-table-column>
            </el-table>
          </div>
          <div class="detail-block">
            <div class="strong">金额信息</div>
            <el-descriptions :column="2" border>
              <el-descriptions-item label="商品金额">￥{{ formatMoney(currentOrder.totalAmount) }}</el-descriptions-item>
              <el-descriptions-item label="运费">￥{{ formatMoney(currentOrder.freightAmount) }}</el-descriptions-item>
              <el-descriptions-item label="优惠合计">-￥{{ formatMoney(currentOrder.discountAmount) }}</el-descriptions-item>
              <el-descriptions-item label="应付金额">￥{{ formatMoney(currentOrder.payAmount) }}</el-descriptions-item>
              <el-descriptions-item v-if="currentOrder.couponDiscountAmount > 0" label="优惠券抵扣">
                {{ currentOrder.couponCode || '-' }} / -￥{{ formatMoney(currentOrder.couponDiscountAmount) }}
              </el-descriptions-item>
              <el-descriptions-item v-if="currentOrder.pointDiscountAmount > 0" label="积分抵扣">
                {{ currentOrder.pointsUsed }} 积分 / -￥{{ formatMoney(currentOrder.pointDiscountAmount) }}
              </el-descriptions-item>
              <el-descriptions-item v-if="currentOrder.pointReward > 0" label="奖励积分">
                {{ currentOrder.status === 'COMPLETED' ? `+${currentOrder.pointReward}` : `待收货后 +${currentOrder.pointReward}` }}
              </el-descriptions-item>
              <el-descriptions-item label="买家备注">{{ currentOrder.remark || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type UploadFile } from 'element-plus'
import { couponApi, mallCategoryApi, mallOrderApi, mallProductApi, mallReviewApi, mallSettingsApi, settingsApi, type MallCategory, type MallOrder, type MallProduct, type MallProductPayload, type MallReview } from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

interface MallSettingsPayload {
  tenantId: number
  tenantName: string
  mallEnabled: boolean
  settings: { supportExpress: boolean; orderNotice: string; afterSalePolicy: string; autoConfirmDays: number }
  theme: { storeName: string; logoUrl: string; bannerUrl: string; listImage: string; primaryColor: string; secondaryColor: string; backgroundColor: string; isDark: boolean }
}

interface RedeemRule {
  id: number
  name: string
  description?: string
  type: string
  triggerType: string
  triggerValue: number
  couponType: string
  couponValue: number
  minOrderAmount?: number | null
  validDays: number
  isEnabled: boolean
}

const activeTab = ref('settings')
const savingSettings = ref(false)
const categoryLoading = ref(false)
const productLoading = ref(false)
const orderLoading = ref(false)
const redeemLoading = ref(false)
const reviewLoading = ref(false)
const categorySubmitting = ref(false)
const productSubmitting = ref(false)
const shipSubmitting = ref(false)
const redeemSubmitting = ref(false)
const categoryDialogVisible = ref(false)
const productDialogVisible = ref(false)
const redeemDialogVisible = ref(false)
const shipDialogVisible = ref(false)
const orderDetailVisible = ref(false)
const editingCategoryId = ref<number | null>(null)
const editingProductId = ref<number | null>(null)
const editingRedeemRuleId = ref<number | null>(null)
const shippingOrderId = ref<number | null>(null)
const productCoverFile = ref<File | null>(null)
const productCoverPreviewUrl = ref('')
const currentOrder = ref<MallOrder | null>(null)
const categoryList = ref<MallCategory[]>([])
const productList = ref<MallProduct[]>([])
const productCoverUrls = reactive<Record<number, string>>({})
const orderList = ref<MallOrder[]>([])
const redeemRuleList = ref<RedeemRule[]>([])
const reviewList = ref<MallReview[]>([])

const mallData = reactive<MallSettingsPayload>({
  tenantId: 0,
  tenantName: '',
  mallEnabled: false,
  settings: { supportExpress: true, orderNotice: '', afterSalePolicy: '', autoConfirmDays: 7 },
  theme: { storeName: 'TOPLEAD', logoUrl: '', bannerUrl: '', listImage: '', primaryColor: '#d7c690', secondaryColor: '#9f905e', backgroundColor: '#131313', isDark: true },
})
const settingsForm = reactive({ supportExpress: true, orderNotice: '', afterSalePolicy: '', autoConfirmDays: 7 })
const categoryForm = reactive({ name: '', sortOrder: 0, status: 1 })
const productFilters = reactive<{ categoryId?: number; status?: number; keyword: string }>({ categoryId: undefined, status: undefined, keyword: '' })
const orderFilters = reactive({ status: '', keyword: '' })
const reviewFilters = reactive<{ status?: number; keyword: string }>({ status: undefined, keyword: '' })
const productForm = reactive({ categoryId: undefined as number | undefined, name: '', subtitle: '', cover: '', imagesText: '', detail: '', type: 'PHYSICAL' as 'PHYSICAL' | 'VIRTUAL', status: 0, sortOrder: 0, price: 0, marketPrice: undefined as number | undefined, stock: 0, sales: 0, weight: undefined as number | undefined })
const shipForm = reactive({ company: '', trackingNo: '', remark: '' })
const redeemRuleForm = reactive({
  name: '',
  description: '',
  triggerValue: 100,
  couponType: 'cash_off',
  couponValue: 10,
  minOrderAmount: 0,
  validDays: 30,
  isEnabled: true,
})

const statusTextMap: Record<string, string> = { PENDING_PAYMENT: '待支付', PAID: '已支付', CLOSED: '已关闭', SHIPPED: '已发货', COMPLETED: '已完成' }
const statusTagMap: Record<string, 'warning' | 'success' | 'info' | 'danger' | 'primary'> = { PENDING_PAYMENT: 'warning', PAID: 'primary', CLOSED: 'info', SHIPPED: 'success', COMPLETED: 'success' }
const reviewStatusTextMap: Record<number, string> = { 0: '待审核', 1: '已通过', 2: '已驳回' }
const reviewStatusTagMap: Record<number, 'warning' | 'success' | 'info' | 'danger' | 'primary'> = { 0: 'warning', 1: 'success', 2: 'danger' }
const heroStyle = computed(() => ({ background: `linear-gradient(135deg, ${mallData.theme.primaryColor} 0%, ${mallData.theme.secondaryColor} 100%)` }))
const mallEnabledText = computed(() => mallData.mallEnabled ? '商品、下单和发货链路已可联动。' : '平台开关未打开，但后台配置可以提前完成。')

const formatMoney = (value?: number | null) => Number(value || 0).toFixed(2)
const formatDateTime = (value?: string | null) => !value ? '-' : value.replace('T', ' ').slice(0, 16)
const formatAddress = (address?: MallOrder['address'] | null) => address ? `${address.province || ''}${address.city || ''}${address.district || ''}${address.detail || ''}` : '-'
const parseImageLines = (value: string) => value.split('\n').map((item) => item.trim()).filter(Boolean)
const formatRedeemBenefit = (rule: any) => rule.couponType === 'discount'
  ? `${Number(rule.couponValue).toFixed(1)} 折券`
  : `满减券 ￥${formatMoney(rule.couponValue)}`

const syncSettings = (payload: MallSettingsPayload) => { Object.assign(mallData, payload); Object.assign(settingsForm, payload.settings) }
const buildProductPayload = (): MallProductPayload => ({ categoryId: productForm.categoryId, name: productForm.name.trim(), subtitle: productForm.subtitle.trim() || undefined, cover: productForm.cover || undefined, images: parseImageLines(productForm.imagesText), detail: productForm.detail.trim() || undefined, type: productForm.type, status: productForm.status, sortOrder: productForm.sortOrder, price: productForm.price, marketPrice: productForm.marketPrice, stock: productForm.stock, sales: productForm.sales, weight: productForm.weight })
const getProductCoverUrl = (product: MallProduct) => productCoverUrls[product.id] || resolvePublicAssetUrl(product.cover, '')
const resolveProductCoverUrls = async (list: MallProduct[]) => {
  await Promise.all(
    list.map(async (product) => {
      try {
        productCoverUrls[product.id] = await resolveSignedUploadUrl(product.cover, '')
      } catch {
        productCoverUrls[product.id] = resolvePublicAssetUrl(product.cover, '')
      }
    })
  )
}
const resetRedeemRuleForm = () => {
  redeemRuleForm.name = ''
  redeemRuleForm.description = ''
  redeemRuleForm.triggerValue = 100
  redeemRuleForm.couponType = 'cash_off'
  redeemRuleForm.couponValue = 10
  redeemRuleForm.minOrderAmount = 0
  redeemRuleForm.validDays = 30
  redeemRuleForm.isEnabled = true
}

const loadMallSettings = async () => syncSettings(await mallSettingsApi.getSettings())
const loadCategories = async () => { categoryLoading.value = true; try { categoryList.value = await mallCategoryApi.getList() } finally { categoryLoading.value = false } }
const loadProducts = async () => { productLoading.value = true; try { productList.value = await mallProductApi.getList({ categoryId: productFilters.categoryId, status: productFilters.status, keyword: productFilters.keyword || undefined }); await resolveProductCoverUrls(productList.value) } finally { productLoading.value = false } }
const loadOrders = async () => { orderLoading.value = true; try { orderList.value = await mallOrderApi.getList({ status: orderFilters.status || undefined, keyword: orderFilters.keyword || undefined }) } finally { orderLoading.value = false } }
const loadRedeemRules = async () => { redeemLoading.value = true; try { redeemRuleList.value = (await couponApi.getRules()).filter((item: RedeemRule) => item.type === 'POINTS_REDEEM') } finally { redeemLoading.value = false } }
const loadReviews = async () => { reviewLoading.value = true; try { reviewList.value = await mallReviewApi.getList({ status: reviewFilters.status, keyword: reviewFilters.keyword || undefined }) } finally { reviewLoading.value = false } }

const saveSettings = async () => {
  savingSettings.value = true
  try { syncSettings(await mallSettingsApi.updateSettings({ ...settingsForm })); ElMessage.success('商城设置已保存') } finally { savingSettings.value = false }
}

const openCategoryDialog = (category?: MallCategory) => {
  editingCategoryId.value = category?.id || null
  categoryForm.name = category?.name || ''
  categoryForm.sortOrder = category?.sortOrder || 0
  categoryForm.status = category?.status ?? 1
  categoryDialogVisible.value = true
}

const submitCategory = async () => {
  if (!categoryForm.name.trim()) return ElMessage.error('请输入分类名称')
  categorySubmitting.value = true
  try {
    if (editingCategoryId.value) await mallCategoryApi.update(editingCategoryId.value, { ...categoryForm, name: categoryForm.name.trim() })
    else await mallCategoryApi.create({ ...categoryForm, name: categoryForm.name.trim() })
    categoryDialogVisible.value = false
    ElMessage.success('分类已保存')
    await loadCategories()
  } finally { categorySubmitting.value = false }
}

const removeCategory = async (category: MallCategory) => {
  try { await ElMessageBox.confirm(`确认删除分类“${category.name}”吗？`, '删除确认', { type: 'warning' }); await mallCategoryApi.remove(category.id); ElMessage.success('分类已删除'); await loadCategories() } catch (error: any) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '删除失败') }
}

const handleProductCoverChange = (file: UploadFile) => {
  if (!file.raw) return
  productCoverFile.value = file.raw
  productCoverPreviewUrl.value = URL.createObjectURL(file.raw)
}

const openProductDialog = (product?: MallProduct) => {
  editingProductId.value = product?.id || null
  productCoverFile.value = null
  productCoverPreviewUrl.value = product ? getProductCoverUrl(product) : ''
  productForm.categoryId = product?.categoryId ?? undefined
  productForm.name = product?.name || ''
  productForm.subtitle = product?.subtitle || ''
  productForm.cover = product?.cover || ''
  productForm.imagesText = (product?.images || []).join('\n')
  productForm.detail = product?.detail || ''
  productForm.type = product?.type || 'PHYSICAL'
  productForm.status = product?.status ?? 0
  productForm.sortOrder = product?.sortOrder || 0
  productForm.price = Number(product?.price || 0)
  productForm.marketPrice = product?.marketPrice == null ? undefined : Number(product.marketPrice)
  productForm.stock = product?.stock || 0
  productForm.sales = product?.sales || 0
  productForm.weight = product?.weight == null ? undefined : Number(product.weight)
  productDialogVisible.value = true
}

const submitProduct = async () => {
  if (!productForm.name.trim()) return ElMessage.error('请输入商品名称')
  if (productForm.price < 0 || productForm.stock < 0) return ElMessage.error('价格和库存不能为负数')
  productSubmitting.value = true
  try {
    if (productCoverFile.value) productForm.cover = (await settingsApi.uploadFile(productCoverFile.value, 'images')).url
    const payload = buildProductPayload()
    if (editingProductId.value) await mallProductApi.update(editingProductId.value, payload)
    else await mallProductApi.create(payload)
    productDialogVisible.value = false
    ElMessage.success('商品已保存')
    await loadProducts()
  } finally { productSubmitting.value = false }
}

const removeProduct = async (product: MallProduct) => {
  try { await ElMessageBox.confirm(`确认删除商品“${product.name}”吗？`, '删除确认', { type: 'warning' }); await mallProductApi.remove(product.id); ElMessage.success('商品已删除'); await loadProducts() } catch (error: any) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '删除失败') }
}

const openRedeemDialog = (rule?: RedeemRule) => {
  editingRedeemRuleId.value = rule?.id || null
  if (!rule) {
    resetRedeemRuleForm()
  } else {
    redeemRuleForm.name = rule.name || ''
    redeemRuleForm.description = rule.description || ''
    redeemRuleForm.triggerValue = Number(rule.triggerValue || 100)
    redeemRuleForm.couponType = rule.couponType || 'cash_off'
    redeemRuleForm.couponValue = Number(rule.couponValue || 10)
    redeemRuleForm.minOrderAmount = Number(rule.minOrderAmount || 0)
    redeemRuleForm.validDays = Number(rule.validDays || 30)
    redeemRuleForm.isEnabled = !!rule.isEnabled
  }
  redeemDialogVisible.value = true
}

const submitRedeemRule = async () => {
  if (!redeemRuleForm.name.trim()) {
    ElMessage.error('请输入规则名称')
    return
  }
  if (redeemRuleForm.triggerValue <= 0) {
    ElMessage.error('所需积分必须大于 0')
    return
  }
  if (redeemRuleForm.couponValue <= 0) {
    ElMessage.error('优惠值必须大于 0')
    return
  }

  redeemSubmitting.value = true
  try {
    const payload = {
      name: redeemRuleForm.name.trim(),
      description: redeemRuleForm.description.trim() || undefined,
      type: 'POINTS_REDEEM',
      triggerType: 'points_redeem',
      triggerValue: redeemRuleForm.triggerValue,
      couponType: redeemRuleForm.couponType,
      couponValue: redeemRuleForm.couponValue,
      minOrderAmount: redeemRuleForm.minOrderAmount || 0,
      validDays: redeemRuleForm.validDays,
      isEnabled: redeemRuleForm.isEnabled,
    }

    if (editingRedeemRuleId.value) await couponApi.updateRule(editingRedeemRuleId.value, payload)
    else await couponApi.createRule(payload)

    redeemDialogVisible.value = false
    ElMessage.success('兑换规则已保存')
    await loadRedeemRules()
  } finally {
    redeemSubmitting.value = false
  }
}

const toggleRedeemRule = async (rule: RedeemRule) => {
  try {
    await couponApi.toggleRule(rule.id, !rule.isEnabled)
    ElMessage.success(!rule.isEnabled ? '规则已启用' : '规则已停用')
    await loadRedeemRules()
  } catch (error: any) {
    ElMessage.error(error?.message || '状态更新失败')
  }
}

const removeRedeemRule = async (rule: RedeemRule) => {
  try {
    await ElMessageBox.confirm(`确认删除规则“${rule.name}”吗？`, '删除确认', { type: 'warning' })
    await couponApi.deleteRule(rule.id)
    ElMessage.success('兑换规则已删除')
    await loadRedeemRules()
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '删除失败')
  }
}

const openOrderDetail = async (order: MallOrder) => { currentOrder.value = await mallOrderApi.getDetail(order.id); orderDetailVisible.value = true }
const openShipDialog = (order: MallOrder) => { shippingOrderId.value = order.id; shipForm.company = ''; shipForm.trackingNo = ''; shipForm.remark = ''; shipDialogVisible.value = true }
const refreshCurrentOrder = async (id: number) => { if (orderDetailVisible.value && currentOrder.value?.id === id) currentOrder.value = await mallOrderApi.getDetail(id) }

const submitShip = async () => {
  if (!shippingOrderId.value) return
  if (!shipForm.company.trim() || !shipForm.trackingNo.trim()) return ElMessage.error('请填写物流公司和运单号')
  shipSubmitting.value = true
  try {
    await mallOrderApi.ship(shippingOrderId.value, { company: shipForm.company.trim(), trackingNo: shipForm.trackingNo.trim(), remark: shipForm.remark.trim() || undefined })
    shipDialogVisible.value = false
    ElMessage.success('订单已发货')
    await loadOrders()
    await refreshCurrentOrder(shippingOrderId.value)
  } finally { shipSubmitting.value = false }
}

const closeOrder = async (order: MallOrder) => {
  try { await ElMessageBox.confirm(`确认关闭订单“${order.orderNo}”吗？`, '关闭确认', { type: 'warning' }); await mallOrderApi.close(order.id); ElMessage.success('订单已关闭'); await loadOrders(); await refreshCurrentOrder(order.id) } catch (error: any) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '关闭失败') }
}

const approveReview = async (review: MallReview) => {
  try {
    await mallReviewApi.audit(review.id, { status: 1 })
    ElMessage.success('评论已通过')
    await loadReviews()
  } catch (error: any) {
    ElMessage.error(error?.message || '审核失败')
  }
}

const rejectReview = async (review: MallReview) => {
  try {
    const { value } = await ElMessageBox.prompt('可选填写驳回原因，用于后台留档', '驳回评论', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputPlaceholder: '请输入驳回原因',
    })
    await mallReviewApi.audit(review.id, { status: 2, rejectReason: value?.trim() || undefined })
    ElMessage.success('评论已驳回')
    await loadReviews()
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '驳回失败')
  }
}

const replyReview = async (review: MallReview) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入回复内容', '回复评论', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValue: review.reply || '',
      inputPlaceholder: '最多 200 字',
    })
    if (!value?.trim()) {
      ElMessage.error('请输入回复内容')
      return
    }
    await mallReviewApi.reply(review.id, { reply: value.trim() })
    ElMessage.success('回复已保存')
    await loadReviews()
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '回复失败')
  }
}

watch(activeTab, (tab) => {
  if (tab === 'orders' && orderList.value.length === 0) void loadOrders()
  if (tab === 'redeem' && redeemRuleList.value.length === 0) void loadRedeemRules()
  if (tab === 'reviews' && reviewList.value.length === 0) void loadReviews()
})
onMounted(async () => { await Promise.all([loadMallSettings(), loadCategories(), loadProducts(), loadOrders()]) })
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;
.mall-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.hero { display: flex; justify-content: space-between; gap: $spacing-lg; align-items: center; color: #fff; }
.hero h4 { margin: 8px 0; font-size: 28px; }
.hero p { margin: 0; max-width: 560px; line-height: 1.7; color: rgba(255,255,255,.88); }
.hero-kicker { display: inline-flex; padding: 6px 10px; border-radius: 999px; background: rgba(255,255,255,.16); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
.hero-stats { display: flex; flex-direction: column; gap: 8px; text-align: right; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: $spacing-md; margin-bottom: $spacing-md; }
.section-head h4 { margin: 0; font-size: 18px; color: $color-text-primary; }
.wrap { flex-wrap: wrap; align-items: flex-start; }
.filters { display: flex; gap: 12px; flex-wrap: wrap; }
.grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; }
.full { grid-column: 1 / -1; }
.strong { font-weight: 600; color: $color-text-primary; }
.sub { margin-top: 4px; font-size: 12px; color: $color-text-secondary; }
.cover-empty, .cover-placeholder, .cover-preview { width: 220px; height: 132px; border-radius: 12px; overflow: hidden; }
.cover-empty { width: 72px; height: 72px; display: flex; align-items: center; justify-content: center; background: #f4f4f5; color: #909399; }
.cover-placeholder { display: flex; align-items: center; justify-content: center; border: 1px dashed #c9cdd4; color: $color-text-secondary; background: #fafafa; cursor: pointer; }
.cover-preview img { width: 100%; height: 100%; object-fit: cover; }
.detail { display: flex; flex-direction: column; gap: 20px; }
.detail-card { padding: 16px; border-radius: 12px; background: #f8f8f8; color: $color-text-primary; line-height: 1.8; }
@media (max-width: 1200px) { .grid-2 { grid-template-columns: 1fr; } }
</style>
