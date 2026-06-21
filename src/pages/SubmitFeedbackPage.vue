<template>
  <div class="scope-submit_feedback_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">{{ t('support.submit_feedback') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">问题反馈入口</div>
          <div class="big">把你遇到的问题、建议或页面异常直接提交出来</div>
          <div class="sub">
            适用于页面显示问题、跳转问题、钱包连接问题、资产显示异常、交易流程疑问等场景。
          </div>
        </div>

        <!-- 反馈表单 -->
        <div class="form" 
             @click="onFormClick">
          <!-- 反馈类型 -->
          <div class="field" 
               @click="onFieldClick('type')">
            <div class="label">
              <span class="label-text">反馈类型</span>
              <span class="req" 
                    @click.stop="onTypeReqClick">{{ t('common.required') }}</span>
            </div>
            <div class="chips" 
                 @click="onChipsClick">
              <div class="chip active" 
                   @click="onChipClick('page')">页面问题</div>
              <div class="chip" 
                   @click="onChipClick('trade')">交易问题</div>
              <div class="chip" 
                   @click="onChipClick('wallet')">钱包问题</div>
              <div class="chip" 
                   @click="onChipClick('asset')">资产问题</div>
              <div class="chip" 
                   @click="onChipClick('suggestion')">功能建议</div>
              <div class="chip" 
                   @click="onChipClick('other')">其他</div>
            </div>
          </div>

          <!-- 问题标题 -->
          <div class="field" 
               @click="onFieldClick('title')">
            <div class="label">
              <span class="label-text">问题标题</span>
              <span class="req" 
                    @click.stop="onTitleReqClick">{{ t('common.required') }}</span>
            </div>
            <div class="input" 
                 @click="onTitleInputClick">
              请简要描述你遇到的问题
            </div>
          </div>

          <!-- 详细说明 -->
          <div class="field" 
               @click="onFieldClick('description')">
            <div class="label">
              <span class="label-text">详细说明</span>
              <span class="req" 
                    @click.stop="onDescReqClick">{{ t('common.required') }}</span>
            </div>
            <div class="textarea" 
                 @click="onDescTextareaClick">
              请填写出现问题的页面、操作步骤、你看到的结果，以及你期望的结果。
            </div>
          </div>

          <!-- 截图或附件 -->
          <div class="field" 
               @click="onFieldClick('attachment')">
            <div class="label">
              <span class="label-text">截图或附件</span>
              <span class="optional">选填</span>
            </div>
            <div class="upload" 
                 @click="onUploadClick">
              <span class="upload-icon"
                    style="font-size: var(--font-size-2xl);">＋</span>
              <span class="upload-text">上传截图 / 附件</span>
            </div>
            <div class="note" 
                 @click="onAttachNoteClick">
              建议附上页面截图或关键报错信息，便于更快定位问题。
            </div>
          </div>

          <!-- 联系方式 -->
          <div class="field" 
               @click="onFieldClick('contact')">
            <div class="label">
              <span class="label-text">联系方式</span>
              <span class="optional">选填</span>
            </div>
            <div class="input" 
                 @click="onContactInputClick">
              填写邮箱、Telegram 或其他可联系信息
            </div>
          </div>
        </div>

        <!-- 提示区域 -->
        <div class="tips" 
             @click="onTipsClick">
          提交反馈给团队人工跟进 (工单/客服系统已下线, 反馈是当前唯一对外提交渠道)。
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="btn light" 
                @click="cancelFeedback">{{ t('common.cancel') }}</button>
        <button class="btn primary" 
                @click="submitFeedback">{{ t('support.submit_feedback') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()

// 页面导航方法
const goBack = () => {
  safeBack(router, 'submit-feedback')
}

const openSearch = () => {
}

const cancelFeedback = () => {
  safeBack(router, 'submit-feedback')
}

const submitFeedback = () => {
  // 这里可以添加表单验证和提交逻辑
}

// 反馈类型芯片点击
const onChipClick = (chipType: string) => {
  // 这里可以添加芯片选择逻辑
}

// 交互事件处理

// noop handlers (auto-generated)
const onAttachNoteClick = () => {}
const onChipsClick = () => {}
const onContactInputClick = () => {}
const onDescReqClick = () => {}
const onDescTextareaClick = () => {}
const onFieldClick = (_a: any) => {}
const onFormClick = () => {}
const onIntroClick = () => {}
const onTipsClick = () => {}
const onTitleClick = () => {}
const onTitleInputClick = () => {}
const onTitleReqClick = () => {}
const onTypeReqClick = () => {}
const onUploadClick = () => {}
</script>

<style scoped>
.scope-submit_feedback_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
}

.scope-submit_feedback_static_v1 * {
  box-sizing: border-box;
}

.scope-submit_feedback_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-submit_feedback_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-submit_feedback_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-submit_feedback_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-submit_feedback_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-submit_feedback_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-submit_feedback_static_v1 .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
}

.scope-submit_feedback_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-submit_feedback_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-submit_feedback_static_v1 .title:hover {
  color: var(--blue);
}

.scope-submit_feedback_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-submit_feedback_static_v1 .search-icon {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .search-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 介绍区域 */
.scope-submit_feedback_static_v1 .intro {
  margin-top: 10px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px 18px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-submit_feedback_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-submit_feedback_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-submit_feedback_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 表单区域 */
.scope-submit_feedback_static_v1 .form {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 18px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .form:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-submit_feedback_static_v1 .field {
  margin-top: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .field:first-child {
  margin-top: 0;
}

.scope-submit_feedback_static_v1 .field:hover {
  transform: translateY(-2px);
}

.scope-submit_feedback_static_v1 .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.scope-submit_feedback_static_v1 .label-text {
  cursor: pointer;
  transition: color 0.2s;
}

.scope-submit_feedback_static_v1 .label-text:hover {
  color: var(--blue);
}

.scope-submit_feedback_static_v1 .req {
  color: var(--red);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .req:hover {
  transform: scale(1.1);
}

.scope-submit_feedback_static_v1 .optional {
  cursor: pointer;
  transition: color 0.2s;
}

.scope-submit_feedback_static_v1 .optional:hover {
  color: var(--green);
}

/* 芯片选择 */
.scope-submit_feedback_static_v1 .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .chips:hover {
  transform: translateY(-2px);
}

.scope-submit_feedback_static_v1 .chip {
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .chip:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-submit_feedback_static_v1 .chip.active {
  background: #111;
  color: #fff;
}

.scope-submit_feedback_static_v1 .chip.active:hover {
  background: #333;
  transform: translateY(-2px);
}

/* 输入框 */
.scope-submit_feedback_static_v1 .input {
  min-height: 54px;
  border-radius: 16px;
  background: var(--soft);
  padding: 0 16px;
  display: flex;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: #8d95a0;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .input:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 文本区域 */
.scope-submit_feedback_static_v1 .textarea {
  min-height: 140px;
  border-radius: 18px;
  background: var(--soft);
  padding: 16px;
  font-size: var(--font-size-lg);
  line-height: 1.7;
  color: #8d95a0;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .textarea:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 上传区域 */
.scope-submit_feedback_static_v1 .upload {
  min-height: 74px;
  border-radius: 18px;
  background: #FAFAFA;
  border: 1px dashed #dbe2ec;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #607082;
  font-size: var(--font-size-md);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .upload:hover {
  background: #F5F5F5;
  border-color: var(--blue);
  transform: translateY(-2px);
}

.scope-submit_feedback_static_v1 .upload-icon {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .upload-icon:hover {
  transform: scale(1.2);
  color: var(--blue);
}

.scope-submit_feedback_static_v1 .upload-text {
  cursor: pointer;
  transition: color 0.2s;
}

.scope-submit_feedback_static_v1 .upload-text:hover {
  color: var(--blue);
}

/* 备注 */
.scope-submit_feedback_static_v1 .note {
  margin-top: 10px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.6;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .note:hover {
  color: var(--blue);
  transform: translateY(-2px);
}

/* 提示区域 */
.scope-submit_feedback_static_v1 .tips {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .tips:hover {
  background: var(--soft);
  border-color: var(--line);
  transform: translateY(-2px);
}

/* 底部按钮栏 */
.scope-submit_feedback_static_v1 .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
}

.scope-submit_feedback_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-submit_feedback_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-submit_feedback_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-submit_feedback_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-submit_feedback_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-submit_feedback_static_v1 .btn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-submit_feedback_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-submit_feedback_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-submit_feedback_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-submit_feedback_static_v1 .intro .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-submit_feedback_static_v1 .form {
    padding: 14px 16px 16px;
  }
  
  .scope-submit_feedback_static_v1 .chips {
    gap: 8px;
  }
  
  .scope-submit_feedback_static_v1 .chip {
    height: 34px;
    padding: 0 12px;
    font-size: var(--font-size-md);
  }
  
  .scope-submit_feedback_static_v1 .input {
    min-height: 50px;
    font-size: var(--font-size-md);
  }
  
  .scope-submit_feedback_static_v1 .textarea {
    min-height: 120px;
    font-size: var(--font-size-md);
  }
  
  .scope-submit_feedback_static_v1 .upload {
    min-height: 68px;
    font-size: var(--font-size-md);
  }
  
  .scope-submit_feedback_static_v1 .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-submit_feedback_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>