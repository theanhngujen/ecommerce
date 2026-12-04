# Imported fashion retail

The retail website of a business that imports and sells shoes, clothing, watches, handbags and perfume from well-known brands directly to customers in Vietnam.

Each entry gives the English name used in code and documents, then the Vietnamese name customers and staff see in the UI (`_Vietnamese_`), then names to avoid.

## Catalog

**Product type**:
One of five fixed kinds of goods: shoes, clothing, watches, handbags, perfume. The product type decides which attributes a product must declare.
_Vietnamese_: Nhóm hàng
_Avoid_: goods kind, industry

**Category**:
A node in the browsing tree, always entirely inside exactly one product type. The roots of the tree are the product types.
_Vietnamese_: Danh mục
_Avoid_: product type (when talking about a tree node)

**Collection**:
A hand-picked set of products that may span several product types (for example "New arrivals"). Not built yet.
_Vietnamese_: Bộ sưu tập

**Brand**:
The maker or label of a product, not the business that sells it.
_Vietnamese_: Thương hiệu

**Attribute schema**:
The list of attribute definitions for one product type; every category in the product type shares it, with no per-category extensions.
_Vietnamese_: Schema thuộc tính

**Gender**:
A product-level attribute on every product type, taking one of three values: Men, Women, Unisex. A Unisex product belongs to both Men and Women when customers browse or filter.
_Vietnamese_: Giới tính
_Avoid_: audience, sex

**Product-level attribute** / **Variant-level attribute**:
An attribute with one value for the whole product (for example material), or an attribute that tells variants apart (for example colour, size, volume).
_Vietnamese_: Thuộc tính cấp sản phẩm / Thuộc tính cấp biến thể

**Product**:
One model of one brand, with a shared description, images and origin information; customers never buy a product directly, they buy one of its variants.
_Vietnamese_: Sản phẩm
_Avoid_: item, article

**Variant**:
The specific choice a customer buys, defined by a combination of variant-level attributes, for example black shoes in size 40 or 100 ml of perfume.
_Vietnamese_: Biến thể
_Avoid_: option, version

**Model code**:
The code the maker gives a model, at product level, for example `SRPD55K1`. Customers can search by it.
_Vietnamese_: Mã mẫu
_Avoid_: item code, product code

**SKU**:
The internal code the business gives a variant, unique across the whole system.
_Vietnamese_: SKU
_Avoid_: item code, variant code

## Prices

**Price**:
The amount a customer pays for a variant, in VND, VAT included.
_Vietnamese_: Giá bán

**Compare-at price**:
The official retail price published by the brand, shown struck through with the label "Giá hãng" next to the price; optional and never lower than the price. It is not the pre-discount price.
_Vietnamese_: Giá hãng
_Avoid_: original price, list price, old price, pre-discount price

**Cost**:
What the business pays to obtain the goods. Not used yet.
_Vietnamese_: Giá vốn
_Avoid_: original price, purchase price

## Visibility

**Hidden**:
A brand or category temporarily left out of the menu and without its own page; it can be unhidden at any time. Hiding does not affect whether products show.
_Vietnamese_: Ẩn

**Draft** / **Published** / **Archived**:
The product lifecycle. Only published products are visible to customers; an archived product is no longer sold but keeps its full history. Archiving is the only way to take a published product off the website.
_Vietnamese_: Nháp / Đã xuất bản / Lưu trữ
_Avoid_: delete, hide (when talking about products)

**Discontinued**:
A variant that is no longer sold, even though its product is still published.
_Vietnamese_: Ngừng bán
_Avoid_: inactive, out of stock

## Stock

**On hand**:
The quantity of a variant physically in the warehouse. There is only one warehouse.
_Vietnamese_: Tồn
_Avoid_: product stock (stock is always per variant)

**In stock** / **Out of stock**:
What customers see about a variant: in stock when on hand minus reserved is greater than 0. A product is in stock when at least one of its visible variants is in stock. Customers never see quantities.
_Vietnamese_: Còn hàng / Hết hàng
_Avoid_: discontinued (when talking about being out of stock)

**Reservation**:
The quantity of a variant that already belongs to an order but has not left the warehouse. A reservation does not reduce on hand; goods leave on hand only at handover.
_Vietnamese_: Giữ hàng
_Avoid_: hold, lock, deduct stock (while the goods are still in the warehouse)

**Sale issue**:
The kind of stock ledger movement written when an order's goods leave the warehouse at handover.
_Vietnamese_: Xuất bán
_Avoid_: deduct stock, ship out

**Stock ledger**:
An append-only list of every change to on hand: variant, quantity up or down, on hand after the change, movement kind, who did it and when.
_Vietnamese_: Sổ xuất nhập
_Avoid_: stock history, stock card

**Stock receipt**:
One recording of goods arriving at the warehouse, with several SKU and quantity lines, the supplier and the arrival date. It cannot be edited once recorded.
_Vietnamese_: Phiếu nhập
_Avoid_: purchase order (that is the order placed with the supplier)

**Stock adjustment**:
A change to on hand outside receipts and sales, always with a reason: stock count, damaged, lost or other.
_Vietnamese_: Điều chỉnh

**Opening stock**:
The first on-hand figure recorded for a variant when the business starts using the system; it can be recorded only while the variant has no stock ledger line.
_Vietnamese_: Tồn đầu kỳ

## Purchasing

**Cart**:
The variants and quantities a customer intends to buy, kept only in the customer's browser. A cart reserves nothing and fixes no price.
_Vietnamese_: Giỏ hàng
_Avoid_: draft order

**Checkout**:
The moment a customer confirms the cart together with delivery details; the system rechecks prices and stock and then creates the order.
_Vietnamese_: Đặt mua
_Avoid_: payment (when talking about creating the order)

**Order**:
A customer's commitment to buy, recording the order lines, delivery address, voucher used, shipping fee, totals and the policy versions in force at checkout; later changes to prices, vouchers or policies never change the order.
_Vietnamese_: Đơn hàng
_Avoid_: purchase order, transaction

**Order line**:
One variant in an order, with its quantity and its price at checkout.
_Vietnamese_: Dòng đơn

**Guest**:
A customer who checks out without signing in; they look up the order through the link sent to the email they entered.
_Vietnamese_: Khách vãng lai

**Shipping fee**:
The delivery charge, set by the delivery province, recorded on the order at checkout.
_Vietnamese_: Phí giao
_Avoid_: ship fee, freight

**Order status** / **Payment status** / **Fulfillment status**:
Three independently tracked aspects of an order. Paid in full does not mean delivered; handed over does not mean delivered to the customer.
_Vietnamese_: Trạng thái đơn hàng / Trạng thái thanh toán / Trạng thái giao hàng

**Payment gateway**:
The external service that takes the customer's money for an order and reports back to the system; currently VNPAY (ADR 0010). Local development uses the payment simulator.
_Vietnamese_: Cổng thanh toán
_Avoid_: wallet, bank (when talking about the gateway)

**Needs reconciliation**:
An order with money received that does not match it: a different amount, or money that arrives after the order expired or was cancelled. The system does not resolve it; staff decide whether to keep the goods or refund.
_Vietnamese_: Cần đối soát
_Avoid_: payment error, stuck order

**Order cancellation**:
The decision to end a whole order before handover, or after a failed delivery; reserved goods are released. An unpaid order is cancelled by the customer, by staff or by its reservation expiring; an order that has received money is cancelled only by staff. Orders are never partly cancelled. It is not a refund: a cancelled order does not mean the customer has their money back.
_Vietnamese_: Hủy đơn
_Avoid_: order reversal, delete order

**Refund**:
Money paid back to the customer, tied to one order, with its own amount, reason, method and status until it has an outcome. An order can have several refunds, each possibly partial; the total refunded never exceeds what the customer paid.
_Vietnamese_: Hoàn tiền
_Avoid_: order reversal, payout (when talking about refunds)

**Forfeited deposit**:
The part of a deposit that is not refunded when a paid pre-order is cancelled; staff decide the refund amount under the pre-order policy, the system applies no rule of its own.
_Vietnamese_: Mất cọc
_Avoid_: deposit penalty, kept deposit

**Failed delivery**:
A parcel that was handed over but did not reach the customer. Afterwards the order is redelivered, or the goods are returned to stock and the order is cancelled.
_Vietnamese_: Giao thất bại
_Avoid_: returned goods, bombed order

**Redelivery**:
A new handover, with a new tracking number, for an order whose delivery failed.
_Vietnamese_: Giao lại

**Return to stock**:
The moment the warehouse records the goods actually received back from the carrier; each line is put back on hand or written off as damaged or lost according to inspection. It neither cancels the order nor refunds.
_Vietnamese_: Nhận hàng hoàn về
_Avoid_: stock receipt (when talking about returned goods), goods return

**Voucher**:
A code the customer types at checkout or pre-order to get a discount on the goods, a fixed amount or a percentage with a cap. At most one voucher per order; many customers can share one code within its usage limit. It never discounts the shipping fee.
_Vietnamese_: Mã giảm giá
_Avoid_: coupon, promotion (when talking about a typed code)

**Redemption**:
One non-cancelled order that used a voucher. The redemption is taken when the order is created and given back when the order is cancelled, before or after payment; a partial refund does not give it back. Customers are identified by email or phone number.
_Vietnamese_: Lượt dùng
_Avoid_: usage, application

**Packing slip**:
A printed page for warehouse staff to pick the right SKUs and quantities for one order, with the delivery address.
_Vietnamese_: Phiếu soạn hàng
_Avoid_: issue note

**Handover**:
The moment warehouse staff give the parcel to the carrier and record the tracking number; goods leave on hand at this moment.
_Vietnamese_: Bàn giao vận chuyển
_Avoid_: ship out, dispatch

**Tracking number**:
The carrier's code for one parcel, typed in by staff.
_Vietnamese_: Mã vận đơn
_Avoid_: order code

## Pre-orders

**Pre-order campaign**:
One opening of deposits for a product after the business has checked supply: the variants accepted, the deposit rate, the expected delivery window and the cancellation/refund terms. Every pre-order belongs to exactly one campaign.
_Vietnamese_: Đợt đặt trước
_Avoid_: lot, batch, order-in

**Pre-order**:
An order for a variant not yet in the warehouse, belonging to a pre-order campaign; the customer pays a deposit first and the remaining balance later. Possible only when the variant is out of stock and a campaign is open; never in the cart.
_Vietnamese_: Đơn đặt trước
_Avoid_: back order, waiting order

**Available for pre-order**:
What customers see about an out-of-stock variant that belongs to an open pre-order campaign with allocation left. Available for pre-order does not count as in stock.
_Vietnamese_: Đang nhận đặt trước
_Avoid_: in stock (for pre-order goods), coming soon

**Pre-order allocation**:
The maximum quantity of a variant a pre-order campaign accepts, based on the checked supply.
_Vietnamese_: Suất
_Avoid_: quota, limit

**Deposit**:
What the customer pays up front for a pre-order, computed as the campaign's rate of the order's goods total after discount. Deposit paid does not mean paid in full.
_Vietnamese_: Tiền cọc
_Avoid_: advance, down payment

**Remaining balance**:
A pre-order's total minus its deposit, shipping fee included. The customer is invited to pay it once all the order's goods have arrived, within a deadline.
_Vietnamese_: Phần còn lại
_Avoid_: shortfall, debt

**Arrived**:
A paid-deposit pre-order whose every unit has been reserved from received stock; arriving goods are allocated to pre-orders in deposit order. From this moment the customer is invited to pay the remaining balance.
_Vietnamese_: Hàng đã về
_Avoid_: received, ready stock

## After-sales

**Support request**:
Something the customer asks the shop to handle, made of a thread of messages between customer and staff, an assignee and a status. Each request has a type: cancellation, return, exchange, warranty or other; every type except other is always tied to an order. A request of type other is tied to an order, a customer account, or only a contact name and email when the chatbot hands a guest over to staff. Customers, staff creating one on the customer's behalf, and the chatbot all create the same kind of request.
_Vietnamese_: Yêu cầu hỗ trợ
_Avoid_: ticket, complaint

**Internal note**:
A message in a support request that only staff see.
_Vietnamese_: Ghi chú nội bộ

**Return**:
The customer sends back some or all of the goods of a delivered order to get a refund. Goods arriving back are put on hand or written off as damaged according to inspection; the money goes through a refund. It is not a cancellation.
_Vietnamese_: Trả hàng
_Avoid_: goods return, exchange (when talking only about returns)

**Exchange**:
The customer sends back delivered goods to receive another variant of the same product, at the same price, with nothing extra to pay. Switching to another product or price means a return and then a new checkout.
_Vietnamese_: Đổi hàng
_Avoid_: size swap (as the general concept)

**Return window**:
The number of days from delivery during which the customer may return or exchange goods under the policy, set per product type. Past the window staff are warned; the request is not rejected automatically.
_Vietnamese_: Hạn đổi trả

## Origin and commitments

**Origin statement**:
What the business itself declares about a product's origin, without evidence.
_Vietnamese_: Thông tin nguồn gốc công bố

**Document**:
An internal document proving where goods came from, such as an import invoice or supplier papers; never made public.
_Vietnamese_: Chứng từ

**Evidenced commitment**:
A commitment the business makes about a product, of one commitment type and backed by at least one document. Official warranty is one kind of evidenced commitment; there is no way to show a warranty without a document.
_Vietnamese_: Cam kết có bằng chứng
_Avoid_: confirmed warranty information

**Commitment type**:
One entry in the fixed list of commitments the business may make, for example Official warranty, International warranty, Import invoice available.
_Vietnamese_: Loại cam kết

## Content

**Policy page**:
A content page of the policy type, such as returns or warranty. Products link to the policy page, not to a specific version of it.
_Vietnamese_: Trang chính sách

**Policy version**:
The content of a policy page at one publication; kept so that orders and customer consents refer to exactly the text in force at that time.
_Vietnamese_: Phiên bản chính sách

## Reports

**Revenue**:
The goods total after discount of orders delivered to the customer, recorded on the delivery date; minus refunds for returns on the date the refund succeeds. Excludes shipping fees, does not separate VAT, excludes forfeited deposits. It is not collections.
_Vietnamese_: Doanh thu
_Avoid_: sales, turnover

**Collections**:
The amounts the payment gateway reports, by date received, minus refunds that have succeeded; split by purpose into full payment, deposit and remaining balance. Never added to revenue.
_Vietnamese_: Tiền thu
_Avoid_: revenue (when talking about money received), cash flow

**Returns deduction**:
The total of succeeded refunds for returns in the period, deducted from revenue; the shipping fee part is not separated.
_Vietnamese_: Hàng trả lại

**Period opening stock** / **Period closing stock**:
A variant's on hand at the start and at the end of a report's date range.
_Vietnamese_: Tồn đầu / Tồn cuối
_Avoid_: opening stock (when talking about a report period: opening stock is the first figure recorded when the system goes live)

**Confirmed order**:
An order that has received money at some point, paid in full or deposit paid. The denominator of the cancellation rate.
_Vietnamese_: Đơn đã xác nhận
_Avoid_: successful order, valid order

**Abandoned order**:
An order cancelled before receiving any money: reservation expired, cancelled by the customer or by staff. Not counted in the cancellation rate.
_Vietnamese_: Đơn bỏ dở
_Avoid_: cancelled order (when talking about unpaid orders)

## Chatbot

**Chatbot**:
The automated assistant on the website that helps customers find and choose products, read size charts and understand policies. It uses only what customers can already see on the website; it does not read orders, does not change data, and can only create a support request when handing over to staff.
_Vietnamese_: Chatbot
_Avoid_: AI, sales bot, virtual assistant

**Conversation**:
The thread of messages between one customer and the chatbot in one chat window. It is not a support request; on handoff, the support request created carries a transcript of the conversation.
_Vietnamese_: Cuộc trò chuyện
_Avoid_: chat session, ticket

**Handoff**:
The chatbot creates a support request on the customer's behalf, when the customer wants a person or the chatbot has no grounds to answer.
_Vietnamese_: Chuyển nhân viên
_Avoid_: forward, escalate
