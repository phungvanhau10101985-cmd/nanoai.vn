# Partner AI — các nhánh luồng xử lý (tách biệt)

Tài liệu này mô tả **các nhánh độc lập** trong pipeline tư vấn kho (fashion messaging). Mục tiêu: lập trình sau này (và công cụ AI) **sửa đúng nhánh**, tránh một thay đổi làm hỏng nhánh khác.

## Nguyên tắc bắt buộc

1. **Mỗi nhánh có điều kiện vào và hành vi đầu ra riêng** — không gộp logic «cho tiện» vào một `if` chung nếu không thật sự cùng nghiệp vụ.
2. **Ưu tiên thay đổi tối thiểu** — chỉ sửa nhánh đang được yêu cầu; không refactor rộng `buildPartnerAiContext` khi chỉ cần chỉnh một regex hoặc một clamp.
3. **Giữ tính loại trừ có chủ đích** — code đã cố tình để các cờ loại trừ lẫn nhau (vd. **Nhánh A** và **Nhánh B** không bật đồng thời). Khi thêm nhánh mới, phải nêu rõ: trường hợp nào **tắt** nhánh cũ.
4. **Hồi quy theo ma trận nhánh** — sau khi sửa, kiểm tra ít nhất: (1) tin kèm link/SKU hỏi thuộc tính một SP, (2) «có mẫu khác không» khi đã có neo, (3) «mẫu khác» khi **chưa** có neo → clarify, (4) widget `context_reply`, (5) tìm kho tổng quát không neo.
5. **Prefix cache DeepSeek** — trong system prompt, luật đứng yên và `[Ngữ cảnh shop bắt buộc]` đứng trước. Tin người thật, luật kho theo nhánh, `sales_stage` và `cta_strategy` nằm cuối (`cacheVolatileSystemTail`). Không đưa trường đổi theo lượt lên trước ngữ cảnh shop.

## Sơ đồ thứ tự (rất quan trọng)

Luồng bắt đầu tại `buildPartnerAiContext` (`src/lib/messaging/partner-ai-llm.ts`):

1. **Thoát sớm — làm rõ / tạm dừng**  
   - `useClarifyShoppingBranch` → prompt clarify, `products` luôn rỗng sau job.  
   - `partnerAiInboundLooksLikePauseConversation` → nhánh pause.  
   Các return này **không** chạy LLM tư vấn kho đầy đủ; không gắn `partner_ai_pipeline_branch` kiểu A/B.

2. **Nhánh có nhãn A/B trong prompt & telemetry** (chạy LLM đầy đủ)  
   Xem bảng dưới.

3. **Sau LLM** — `src/lib/messaging/partner-ai-run-jobs.ts` áp **clamp** theo từng cờ (thứ tự trong file quan trọng). Không đổi thứ tự clamp nếu chưa phân tích xung đột.

## Bảng nhánh chính

| Nhãn nội bộ | Ý nghĩa nghiệp vụ | Điều kiện cốt lõi (tóm tắt) | Cờ / field chính | `partner_ai_pipeline_branch` (tin outbound `raw_payload`) |
|-------------|-------------------|------------------------------|-------------------|---------------------------------------------------------------|
| **Nhánh A** | Gợi ý **mẫu / loại / kiểu khác**, tương tự, gần giống — **carousel + vector** trên kho | `customerMessageWantsSimilarCatalogVersusLastConsulted` | `similarCatalogVersusLastConsulted` | `similar_alternatives_catalog` |
| **Nhánh B** | Tư vấn **đúng một** SP neo từ **link / payload** (`page_context`, SKU, …), không tìm rộng | Có `page_context` đủ điều kiện + resolve được dòng kho + **không** phải ý «mẫu khác» | `inboundAnchoredProductConsultBranch`, `inboundAnchoredConsultRow` | `inbound_anchored_product_consult` |
| **Làm rõ (clarify)** | Chưa có neo / chưa rõ SP — **không** carousel kho | Rời nhánh chính sớm trong `buildPartnerAiContext` | `clarifyShoppingIntent === true` | *(không set A/B)* |
| **Mã mẫu trần / tư vấn + SĐT** | Chỉ khi classifier đang `clarify` (hoặc lỗi). `K4627` không kèm SĐT → `explicit_sku_consult`. Tin có SĐT và đang `clarify` thì trả lời sẵn: nhận số, hỏi đang muốn xem gì. Không gắn Zalo ở nhánh này. Có mã mẫu ở tin trước thì nhắc mã đó. | Không đụng follow_up, mua, mẫu khác, tìm mới, tạm dừng, thẻ Tư vấn, tra đơn, chính sách. Prompt phân loại giữ nguyên. | `partner-ai-bare-code-consult.ts`, `partner-ai-phone-lead.ts` | `explicit_sku_consult` hoặc outbound `consult_phone_zalo` |
| **Zalo cá nhân — người shop** | Tám trường hợp: xin người thật; không đặt được trên web; cọc chưa hoàn tất; không liên lạc được hoặc tố lừa; hỏi thành phần, độ dày, xuất xứ, độ ấm, số ngăn, giặt; đã chốt màu size mà shop vừa bảo bấm Mua; đã đưa SĐT hoặc tên mà shop xin lại mã đơn; ảnh không giống. Một lần mỗi hội thoại. Câu giờ hành chính, link và nút mở `zalo.me` cá nhân. Size theo đại đa số, khuyến mại và giao trong ngày không vào nhánh này. | Chạy trước LLM. Không có `zalo_personal_url` thì bỏ qua, AI tư vấn tiếp. | `partner-ai-human-zalo-handoff.ts`, `partner-ai-inbound.ts` | outbound `human_zalo_handoff` |
| **Câu chủ shop đã chốt (thời trang)** | Không đặt được / kẹt email → đưa Zalo, không bảo bấm Mua ngay. Xin ảnh thật → mời Zalo, không gửi ảnh máy tạo. Hỏi nguồn hàng → nói thẳng hàng đặt từ Trung Quốc. Đơn quá hạn → xin lỗi, mail báo shop. Đổi màu, đổi mẫu đơn đã đặt → chuyển Zalo kèm mã đơn. Hỏi số đo kho chưa ghi → nói chưa có, mời Zalo, không hỏi lại size. Ảnh chưa khớp đúng mẫu → nói chưa thấy rồi đưa mẫu gần giống. Quần nam size số → có cân nặng thì theo số kg shop ghi trên quần; chỉ có size chữ thì quy đổi tham khảo S 28–29, M 30–31, L 32–33, XL 34–36. | Số Zalo, số ngày giao và COD chỉ lấy từ `product_consultation_context`; shop không ghi thì giữ luồng cũ. Chạy sau nhánh Zalo cá nhân, trước classifier. | `partner-ai-shop-answer-rules.ts`, `fashion-size-recommendation.ts` (`numericPants`), `partner-order-lateness.ts`, `partner-order-late-notice.ts` | *(không set)* |
| **Email SĐT cho admin** | Mọi tin khách có SĐT di động: gửi nội dung câu hỏi và số tới email chủ shop, nhân viên và `notify_email`. | Không đổi câu trả lời của tra đơn, chính sách, chốt mua. | `emailShopAdminsCustomerPhoneLead` | *(không set A/B)* |
| **Follow-up 1 SP (no vector)** | Hỏi tiếp thuộc tính SP vừa tư vấn, **một dòng kho**, không ANN cả kho | `followUpSingleProductNoVector` + có `lastConsultedRow` (hoặc widget neo) | `useLastConsultedContext`, `followUpSingleProductNoVector` | *(không set A/B; có clamp trong job)* |
| **Widget `context_reply`** | Khóa 1 dòng theo intent widget | `forceSingleRowContextFromWidgetIntent` | `forceSingleRowContextReply` | *(ưu tiên clamp một dòng)* |
| **Neo SKU / trang (không similar, không B)** | Khớp mã trong tin/trang, thường **≤1 thẻ** | `explicitSkuRows` + không bật A | `explicitSkuRows` | *(mặc định)* |
| **Ảnh góc chi tiết (template)** | Khách hỏi góc rất cụ thể (bên trong/trước/sau/đáy/ngăn...) → **không tạo ảnh AI**; gửi thẻ và điều hướng bấm **Xem chi tiết** trên web | `customerMessageAsksSpecificPhotoAngleDetail` + có dòng kho neo | `specificAnglePhotoRequest`, `specificAnglePhotoTemplateInventoryRows` | `photo_angle_detail_template` |
| **Page context — mã không có kho, gợi ý theo ảnh** | Trang/embed có `page_context` + ảnh nhưng **không** resolve được dòng kho → vector ảnh ngoài so với kho | `inboundPageSkuMissImageSimilarFallback` | `fetchInventoryRowsSimilarToExternalImageUrl` | `page_context_image_similar_fallback` |
| **Neo đơn (ảnh CK / tra cứu)** | Giữ **một mã DH** từ ảnh CK (`SEVQR DH…`) hoặc lần tra cứu, tư vấn đúng đơn đó đến khi khách **đổi chủ đề / đơn khác**. **Không** intercept câu hỏi hoàn/hủy/không ưng **hay hỏi chính sách cọc/giao** (đi job `policy_or_order_support`). | `bound_order` trên `raw_payload`; `inboundTextLooksLikeOrderStatusAsk` ≠ `inboundTextLooksLikeShopPolicyAsk` | `partner-ai-bound-order.ts`, `partner-ai-inbound.ts`, `partner-ai-purchase-intent.ts` | *(intercept trước LLM; không set A/B)* |
| **Chính sách shop (SaaS)** | Cọc/COD/thời gian giao/đổi trả — **ý định** `policy_or_order_support`. Nguồn cọc trong chat: chỉ `product_consultation_context`. FAQ và tin shop cho phần còn lại. **Cấm** bịa % cọc, mã đơn, size đã chốt. Neo thẻ / `page_context` **không** cô lập 1 SKU. | `inboundTextLooksLikeShopPolicyAsk`; `partnerAiIntentYieldsCardConsultIsolation` | `partner-ai-purchase-intent.ts`, `partner-ai-intent-router.ts`, `partner-ai-llm.ts` | `policy_or_order_support` |
| **Tìm kho mặc định** | Keyword + vector theo tin | Không thuộc các nhánh trên | `invForContext` rộng | *(mặc định)* |
| **Ảnh khách upload** | OCR/SKU trên ảnh → vector; ≥86% khóa mẫu; dưới 86% carousel | Tin widget có `guest_media` / `[Customer image:]` | `widget-guest-post`, `partner-ai-photo-item-consult` | `image_sku_match` / `image_visual_lock` / vision pick |
| **Ảnh hậu mãi** | Chỉ khi **caption hoặc tin inbound khách** có ý đổi size/hoàn, hoặc OCR ra vận đơn/CK/screenshot đơn. `order_code_screen`: web khách = mã bắt đầu `DH`; SaaS = mã nền tảng đã quy định (vd. `188COMVN01`). Tra đúng mã, không vision. Một lượt nhiều ảnh cùng mã chỉ một tin | `classifyAfterSalesImage` — **cấm** lấy chữ «đổi size» từ tin shop | `partner-ai-after-sales-image.ts` | `guest_after_sales_image_reply` |

## Loại trừ giữa Nhánh A và Nhánh B

Trong code, **Nhánh B** được định nghĩa có điều kiện `!similarCatalogVersusLastConsulted`.  
Nghĩa là: nếu khách vừa gửi **ngữ cảnh SP** vừa hỏi kiểu **«mẫu khác»**, hệ thống đi **Nhánh A**, không phải B. Đây là hành vi **cố ý** (carousel tương tự ≠ tư vấn thuộc tính một mã).

**Không** được bỏ điều kiện này trừ khi có quyết định sản phẩm rõ và cập nhật cả prompt lẫn QA.

## Ý định thắng neo thẻ (SaaS)

Khách vừa bấm **Tư vấn** / đang xem PDP (`page_context`) rồi hỏi **cọc, COD, bao lâu nhận, đổi trả, check đơn**: đi `policy_or_order_support`, **không** `card_consult_isolated`. Cọc trong câu trả lời chat lấy từ ngữ cảnh admin của **đúng `partnerId`**. Hỏi màu/size/chất liệu đúng mẫu đó vẫn isolate / Nhánh B / follow-up như cũ. Câu hỏi kích thước trên ảnh không có ý đổi size vẫn là tư vấn sản phẩm. Caption chính sách hoặc lỗi form không chạy tìm mẫu bằng ảnh.

## Ví dụ Nhánh B — «Mã SP trên trang + ảnh + hỏi chất liệu»

- Khách xem trang chi tiết SP trên shop (HTML có «Mã SP: **A6009**» — class kiểu `copy-code-product`); widget/embed gửi `page_context.sku` / `inventory_id` kèm tin; khách có thể **đính ảnh** cùng sản phẩm và hỏi *«Da gì vậy»*.
- **Bắt buộc:** phản hồi căn cứ **dòng kho** khớp A6009 (tên, mô tả, chất liệu, …) — **không** bịa loại hàng (vd. váy voan) khi kho là túi da.
- **Kỹ thuật:** trong nhánh không phải `product_card_consult`, `buildPartnerAiContext` **ưu tiên** `fetchInventoryRowsFromPageContextSku` **trước** `fetchInventoryRowsByExplicitSku`, vì chuỗi `latestCustomerMessage` có thể gồm nhiều tin khách (job gộp tail): tránh lấy nhầm SKU từ tin cũ rồi bỏ qua mã đang xem.
- **Prompt user (Nhánh B):** chỉ **một** lần `formatInventoryLines` cho đúng dòng kho; **không** lặp khối SKU / snapshot follow-up / transcript dài — xem `partner-ai-llm.ts`.

## File tham chiếu (sửa nhánh thì mở đúng chỗ)

| Mục đích | File gợi ý |
|----------|------------|
| Điều kiện vào A (từ khóa «mẫu khác», …) | `src/lib/messaging/partner-inventory-ai-search.ts` — `customerMessageWantsSimilarCatalogVersusLastConsulted`, `SIMILAR_CATALOG_INTENT_RE` |
| Ghép prompt, cờ B, khối `[Nhánh A]` / `[Nhánh B]` | `src/lib/messaging/partner-ai-llm.ts` — `buildPartnerAiContext` |
| Parse LLM, clamp `products`, gắn `partner_ai_pipeline_branch` | `src/lib/messaging/partner-ai-run-jobs.ts` |
| Clarify widget / heuristic mơ hồ | `src/lib/messaging/partner-ai-widget-intent-classifier.ts`, `partner-ai-unclear-intent.ts` |

## Telemetry

- `partner_ai_pipeline_branch`:  
  - `inbound_anchored_product_consult` — ưu tiên khi bật (Nhánh B).  
  - `page_context_image_similar_fallback` — mã/link trang không có trong kho; danh sách kho = gợi ý theo ảnh (vector).  
  - `similar_alternatives_catalog` — khi Nhánh A và chạy LLM đầy đủ (không clarify).  
  - `photo_angle_detail_template` — khách hỏi góc ảnh cụ thể; runner gửi template + thẻ, không sinh ảnh AI.

Dùng để debug và để sau này không đổi nghĩa key một cách âm thầm.

## Checklist trước khi merge (gợi ý)

- [ ] Thay đổi có nằm **trong một nhánh** và không làm lệch điều kiện nhánh khác?
- [ ] Có cập nhật regex / heuristic: test vài câu biên A, B, clarify?
- [ ] Có chạy `tsc` / lint cho file đã sửa?
- [ ] Nếu thêm nhánh mới: đã bổ sung **một dòng** vào bảng trong tài liệu này chưa?

---

*Cập nhật lần cuối: màn «Thanh toán cọc» + mã DH là `order_code_screen` (tra đơn, một tin cho mỗi mã). Ảnh sản phẩm, vận đơn, biên lai đã nhận cọc và đổi size giữ nhánh cũ.*
