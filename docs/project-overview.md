# Project overview: e-commerce for imported brand-name fashion

> A product and business direction document, used to agree the scope with the business owner and the delivery team. It is not yet a technical specification or an issued sales policy.

## 1. Direction and goals

The project builds a retail website for a business that imports and directly sells shoes, sandals, clothing, watches, handbags and perfume from well-known brands. The business manages the goods, prices, orders and after-sales service; it does not run a marketplace for many sellers.

The website serves customers in Vietnam, in Vietnamese, with prices in VND and domestic delivery. Two ways of selling coexist: **in-stock goods** and **pre-order goods, with the customer paying a deposit directly on the website**.

The experience aims to help customers **trust the origin of the goods, choose the right item and understand the terms of purchase**. The website is at once a showcase for the goods, a sales channel and an operations tool for the business.

| Goal                         | What it must achieve                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Build trust                  | Clear, grounded information about products, origin, prices and after-sales policies                  |
| Help customers choose        | Easy search by brand, need, budget and attributes; buying guides and chatbot support                 |
| Complete the purchase        | Customers know what they buy, how much to pay, when they can expect the goods and how to track them  |
| Reduce manual work           | Staff manage stock, money received, orders and import progress in one place                         |
| Keep customer relationships  | Purchase history and after-sales care; loyalty points developed in a later phase                     |

The launch version focuses on purchasing, pre-orders, payment, vouchers and a basic AI chatbot. Earning and redeeming points comes after the sales flow is stable.

## 2. Users and responsibilities

| User group                          | Needs and scope of use                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Shoppers                            | Browse and search products, choose a variant, buy or pre-order, pay, track orders and send support requests               |
| Sales / customer care staff         | Advise, follow orders and support requests, update import progress, handle returns/warranty and conversations handed over |
| Warehouse staff                     | Receive stock, manage quantities per variant, check arriving goods, prepare goods and record handover to the carrier      |
| Business owner / administrator      | Manage staff and access, prices, promotions, policies, approve exceptions and read reports                                |

One person may hold several roles at first. Permission to change prices, adjust stock and handle refunds must be granted explicitly, with a history of actions for later lookup.

Customers can browse the catalog and ask about products without signing in. A customer account serves delivery details, purchase history and future benefits; verification when looking up an order must protect the recipient's information.

## 3. Catalog and goods model

### 3.1. Products and variants

Each product has a brand, category, name, images, description, usage/care instructions and applicable policies. Specific attributes must fit each product type, rather than forcing every product into one shared set of fields.

| Product type      | Specific information to support                                                     |
| ----------------- | ----------------------------------------------------------------------------------- |
| Shoes, sandals    | Size and size system, colour, material, how to measure/choose a size                |
| Clothing          | Size, colour, material, fit, size chart                                             |
| Watches           | Model code, case size, material, movement type and confirmed warranty information   |
| Handbags          | Dimensions, colour, material, style and included accessories                        |
| Perfume           | Volume, concentration, scent family, packaging and storage instructions             |

A **variant** is the specific choice a customer buys, for example a pair of black shoes in size 40 or a 100 ml bottle of perfume. Price, item code and stock are managed at variant level when they differ. The product's overall quantity must never be used to conclude that every size/colour is in stock.

### 3.2. Ways of selling and supply

- **In stock:** shows the quantity available to sell from the warehouse, processing time and expected delivery.
- **Pre-order:** shows whether orders are accepted, the published price, the deposit, the amount still to pay, the expected delivery time and the cancellation/refund terms.
- **Temporarily out of stock or no longer accepting orders:** the status is shown clearly; out-of-stock goods are never automatically turned into pre-order goods unless the business has opened that option.

The same model can be both in stock and on pre-order. The customer's choice must be recorded clearly on the order so staff know the supply source and the delivery promise that goes with it. Deposits are accepted only after the business has checked supply and set the terms of sale.

### 3.3. Origin and commitments

The website needs content about the business, its import/inspection process, the condition of products and after-sales policies. Documents or evidence of the source of goods are stored for cross-checking; what is made public is approved by the business, and internal documents or partner information are never published automatically.

Distinguish **information published by the business** from **commitments backed by evidence**. Do not assume the business is a brand-authorised dealer; do not attach an official or international warranty to every product. The chatbot uses the same approved content.

## 4. Scope of the launch version

| Feature group              | Capabilities in phase 1                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Product discovery          | Categories, brands, search by name/code, filters for price, way of selling and attributes per product type               |
| Product detail             | Images, origin information, variants, price, availability, choosing/care guides, return/warranty policies               |
| Cart and checkout          | Choose variant/quantity, recipient details, shipping fee, voucher, recheck of price and supply before confirmation       |
| Pre-orders                 | Publish terms, take deposits on the website, track imports, notify arrival and collect the remainder                     |
| Payment                    | Track money received/still due, transaction history, query transactions with unclear outcomes and manage refunds         |
| Account and order tracking | Delivery details, purchase history, order status and support requests; verified access to order information             |
| Warehouse and orders       | Item codes, stock per variant, receiving/adjusting stock, preparing goods and handing over to carriers                   |
| Vouchers                   | Fixed-amount or percentage discounts, validity period, conditions and usage limits                                        |
| Customer care              | Notices of important changes, return/warranty intake and requests handed over from the chatbot                           |
| AI chatbot                 | Find/suggest products, explain information and policies, hand over to staff when needed                                  |
| Administration and reports | Permissions, action history, sales summaries, transactions, deposits, amounts still due and orders needing action        |

In the first phase, staff may update import progress and tracking numbers in the admin. Automatic connections to suppliers or carriers are not required to run the launch version.

Not in phase 1: earning/redeeming points, a separate mobile app, a multi-seller marketplace, multi-currency payment, multiple warehouses and AI that completes transactions on its own.

## 5. Main business flows

### 5.1. Buying in-stock goods

```mermaid
flowchart LR
    A[Choose product and variant] --> B[Check stock and price]
    B --> C[Enter delivery details]
    C --> D[See shipping fee and voucher]
    D --> E[Confirm order and pay]
    E --> F[Prepare goods]
    F --> G[Deliver]
    G --> H[Complete or handle after-sales]
```

The system checks what can be sold at the moment of confirmation, so it never accepts more than the available quantity when several customers buy the same variant. Holding goods while waiting for payment needs a time limit; the exact duration is settled in detailed design.

The price, discount, shipping fee and policies the customer accepted are stored with the order. Changing a price in the catalog does not change confirmed orders.

### 5.2. Pre-order with a deposit on the website

```mermaid
flowchart LR
    A[Choose pre-order goods] --> B[See price, deposit and terms]
    B --> C[Create order awaiting deposit]
    C --> D[Pay deposit on the website]
    D --> E[Confirm deposit received]
    E --> F[Order from supplier and update progress]
    F --> G[Goods arrive and are checked]
    G --> H[Notify and collect the remainder]
    H --> I[Prepare and deliver]
```

Before paying a deposit, the customer must see the order total, the amount due now, the remainder, known fees, the expected delivery window and the cancellation/refund terms. The deposit can be configured per item; this document does not set a common rate.

An order is confirmed as **deposit received** only after the transaction result is verified. When goods arrive, staff check them and then notify the customer to pay the remainder. The initial direction is to collect in full before delivery; the payment deadline and how overdue payments are handled must be issued by the business.

Do not substitute a model, change size/colour or raise the price of a confirmed order. If supply conditions change, staff discuss with the customer and record the customer's choice under the published policy.

**Illustrative example:** for an order with a total of 5,000,000 VND and an assumed 30% deposit, the customer pays 1,500,000 VND first and 3,500,000 VND later. This is only a calculation example, not a settled deposit policy.

### 5.3. A cart with both in-stock and pre-order goods

The proposal is to split it into an in-stock order and a pre-order. Before the customer confirms, the website shows each group clearly, the amount to pay, the shipping fee and the expected delivery schedule. Customers must not be led to think everything will arrive together.

Vouchers are checked per eligible order and never double a benefit just because the order was split. Whether to combine deliveries is an operating policy to settle before launch.

### 5.4. Separate status tracking

| Aspect      | What to track                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| Order       | Awaiting confirmation, processing, completed or cancelled                                             |
| Payment     | Awaiting payment, deposit received, paid in full; refund transactions in progress/refunded and amounts |
| Import      | Not ordered, ordered, in transit, arrived at the warehouse or with an issue                           |
| Delivery    | Not prepared, preparing, handed over, in delivery, delivered or failed delivery                       |
| After-sales | Request received, under assessment and the outcome of the return/warranty                            |

These labels describe business needs, not the final technical set of states. **Deposit paid does not mean paid in full; paid in full does not mean delivered.**

### 5.5. Handling exceptions

| Situation                                   | Desired behaviour                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Variant out of stock at confirmation        | Stop the checkout, say so clearly and let the customer adjust; never go negative or switch to pre-order on its own  |
| Payment failed/expired                      | Keep the order unpaid; allow checking the result or retrying without creating a duplicate obligation to pay         |
| Transaction notice arrives several times    | Record it once; never add money, deduct stock or use a voucher more than once                                       |
| Successful transaction but the order expired| Put it on the reconciliation list; check whether it can be fulfilled or refunded, never deliver before conditions are met |
| Imports arrive late                         | Update progress, notify proactively and handle the customer's choice under the published terms                     |
| Goods cannot be imported                    | Stop taking affected orders, contact customers and refund what was received under the applicable policy/commitment  |
| Returns or failed deliveries                | Someone is responsible and there is a handling history; restocking is based on goods actually received and inspected |

## 6. Payment and vouchers

### 6.1. Payment, reconciliation and refunds

The proposal is to start with one payment gateway serving the Vietnamese market, supporting payments for in-stock goods, deposits and the remainder of pre-orders. No provider has been chosen yet; integration and real terms of use must be confirmed. (M3 chose ZaloPay, then switched to VNPAY: see `docs/adr/0010-vnpay-thay-zalopay.md`.)

Each transaction is tied to the right order and the right purpose. The admin shows the total due, money received, money refunded and the amount still to collect. Reports separate deposits of undelivered orders from the value of completed orders, so the owner does not confuse money received with delivery results.

The system must verify notices from the gateway, match order/amount and handle duplicate notices. The VNPAY documentation distinguishes the server notification URL (IPN), used to update transactions, from the customer return page, used to display the result. This is a design reference, not yet a decision to choose VNPAY. [VNPAY payment integration reference](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html).

Transactions with an unclear outcome must be reconciled before asking the customer to pay again. Refunds must be tracked until they have an outcome, separately from the cancellation action; VNPAY has separate documentation for querying and refund requests. [QueryDr and Refund reference](https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr%26refund.html).

Cash on delivery or manually reconciled bank transfers are added only once the business settles the need and the process. The website never needs to store card details.

### 6.2. Basic vouchers

- Support fixed-amount or percentage discounts; percentage discounts can have a maximum discount.
- Have a validity period, minimum order value, product/way-of-selling scope and usage limits.
- The proposal is one voucher per order in the first version; show the reason when a code is invalid.
- Recheck conditions when the order is confirmed, not only when the customer types the code in the cart.
- For pre-orders, the benefit is applied once to the eligible order; the deposit and the remainder do not each receive the same benefit again.

Rules for the shipping fee, the basis for the discount and handling benefits on cancellation/refund must be published before launch. Loyalty points are not combined in phase 1.

## 7. AI chatbot for advice

### 7.1. Role and capabilities

The chatbot is an assistant that helps customers learn and choose, using the catalog and policies managed by the business.

| Capability                | Example                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| Clarify needs             | Ask about budget, product type, occasion or preferences when information is missing        |
| Find and suggest products | Suggest bags within a budget or shoes in the customer's size, with product links          |
| Explain attributes        | Explain how to read a size chart, compare materials/volumes from existing information     |
| Answer policy questions   | Explain in-stock purchase, deposits, delivery, returns and warranty from approved content |
| Hand over to staff        | Take requests to verify imported goods, complaints or cases without data                   |

### 7.2. Sources of information and limits

Descriptions and policies come from approved content. Price, stock, pre-order availability and arrival schedules come from the business system at the time of the conversation. If reliable data cannot be obtained, the chatbot must say it cannot confirm and direct the customer to staff or the relevant page.

The chatbot never commits on its own to authenticity, dealer status, a perfect fit or a firm delivery date without grounds. Size suggestions are only support based on the size chart and what the customer provides.

In the first phase the chatbot does not edit orders, change prices, create vouchers, take money or refund. Personal order information is given only through a verified lookup flow or by staff with the right permission.

Handed-over requests need a place to land and a handling status in the admin. Outside service hours customers can leave a request through the published channel; staff are not assumed to be on duty around the clock. When the AI service fails, browsing and buying still work.

## 8. Operations and the overall solution

### 8.1. The business's work

Before launch, the business prepares product data, images, size charts, origin content, policies and a contact person for each process. For pre-orders, someone must update progress and proactively handle orders about to run late.

Warehouse staff check quantity and condition on receipt, prepare the right variant for delivery and record adjustments with a reason. Sales staff follow deposits, remainders, support requests and transactions to reconcile. The owner reviews the exception list to decide in time.

### 8.2. System components

```mermaid
flowchart TB
    Customer[Customer website] --> Core[Business system]
    Admin[Staff admin] --> Core
    Customer --> Chat[AI chatbot]
    Chat --> Knowledge[Approved content and limited product lookup]
    Knowledge --> Core
    Core --> Data[Product, stock, customer and transaction data]
    Core --> Media[Image and document storage with access control]
    Core <--> Payment[Payment gateway]
    Core --> Notify[Notification service]
    Core -. When automation is needed .-> Shipping[Carrier]
```

The website is designed mobile first; staff work through the admin. The business system manages the feature groups: products, stock, orders/pre-orders, payment, promotions and customer care.

The proposal is to start with a single unified business system, with clearly separated feature groups to keep delivery and operation simple. Price, stock and transaction data have one official source; the chatbot may only look up the information it needs and never reads internal import documents directly.

Foundation requirements include permissions, protection of customer data and documents, recording important actions, recoverable backups and monitoring of payment/notification/AI errors. These are conditions for real operation, not a separate feature phase.

The programming language, database, AI provider, infrastructure and budget/timeline are not decided yet. These decisions depend on the team, the expected scale and running costs once the business is agreed.

## 9. Roadmap

| Phase                 | Contents                                                                                                                 | Evaluation criteria                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 1. Launch             | The full scope in section 4; complete both in-stock/pre-order flows, payment, vouchers, administration and a basic chatbot | Customers complete transactions; staff handle orders, exceptions and reconciliation without losing track of money or goods |
| 2. Customer retention | Earning/redeeming points, wish lists, post-purchase reviews and back-in-stock notices                                    | Stable sales flow, reliable transaction data and someone to run the customer programme                 |
| 3. Optimisation       | Personalised suggestions, shipping automation, promotion analysis; multiple warehouses when needed                       | Prioritised by usage data, cost and real operating problems                                            |

**Loyalty direction:** earn points for eligible completed transactions; adjust on cancellation/return, keeping a history of additions/deductions to explain to customers. The earning rate, redemption value, expiry, maximum use and how points combine with vouchers are designed in phase 2. Points are not treated as a wallet and no withdrawal is promised.

No release dates are set while the team and budget are unknown. Each phase needs a scope and acceptance criteria before work starts.

## 10. Quality checks and measurement

### 10.1. Scenarios to accept during the build

| Scenario                                     | Result to verify                                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Buying an in-stock size                      | The order stores the right variant, price, quantity and recipient; stock and notices update correctly |
| Several customers buying the last unit       | Never confirm beyond available supply; the customer who misses out gets a clear notice                |
| Voucher with unmet conditions                | State the reason, compute the total correctly and let the customer continue as they choose            |
| Successful deposit                           | Show money received, the remainder and import progress correctly; not marked paid in full or delivered |
| Failed payment or duplicate notice           | Record no money before verification, no duplicate processing, and a path to reconciliation            |
| Cart with both ways of selling               | Customers clearly see the orders, fees, amounts to pay and delivery times before confirming           |
| Late or failed imports                       | Updates, notices, a person in charge and a history of resolution/refund                               |
| Cancellation or return                       | Distinguish the cancellation decision, the refund and goods actually restocked; never assume everything is done |
| Chatbot without data or AI service failure   | Never invent prices/stock/promises; offer a handover path and never block purchasing                  |
| A person without access                      | Cannot see other people's orders or change information beyond the granted permissions                 |

These are acceptance requirements for the future system, not test results of existing software.

### 10.2. Proposed operating metrics

| Metric                    | How it is tracked and what it means                                                                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purchase completion rate  | Checkout sessions with at least one order receiving its full initial amount over all checkout sessions started; each session counts once even if split, distinguishing in-stock full payments from pre-order deposits |
| Cancellation rate         | Cancelled orders over confirmed orders, grouped by reason and way of selling                                                                                                                              |
| On-time delivery rate     | Orders delivered no later than the promised date over orders due for delivery in the period, including late orders not yet delivered                                                                      |
| AI advice effectiveness   | Share of conversations linked to at least one order over all conversations within an agreed window, with the handoff rate; this is a correlation to watch, not proof that the AI created the sale       |
| Money and goods position  | Deposits held, amounts still due, transactions awaiting reconciliation, late imports and variants running low                                                                                            |

No numeric targets are set. The way data is recorded must be agreed and baseline figures collected before setting improvement targets.

## 11. Decisions to settle before delivery

| Decision                          | What must be agreed                                                                                          | Main owner                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Origin and warranty policy        | Evidence that may be published; scope of the business's commitments and of the brand's                      | Business owner                            |
| Pre-order terms                   | Ability to take orders, quantity limits, price, deposit rate/amount and expected delivery time per item     | Business owner and import lead            |
| The remainder                     | Payment deadline after the arrival notice, reminders and handling of overdue payments                       | Business owner                            |
| Cancellation/returns/refunds      | In-stock versus pre-order, conditions per product type, late or failed imports and related costs            | Business owner and customer care          |
| Shipping fees and delivery        | Fee table, service area, combined/split delivery, suitable carriers per kind of goods, including perfume    | Operations lead                           |
| Payment gateway and methods       | Deposits/remainders, reconciliation/refunds, terms of use, cost and whether to offer COD/bank transfer      | Business owner and delivery team          |
| Vouchers                          | Eligible products/orders, discount basis, limits and benefits on cancellation/refund                        | Business owner                            |
| Customer care and AI              | Intake channels/hours, who handles handovers, approved content and AI service budget                        | Customer care lead                        |
| Delivery resources                | Team, budget, expected scale, infrastructure requirements and the post-launch operating plan                | Business owner and delivery team          |

The open items above are business decisions to complete before turning this document into a delivery specification. Examples or default proposals in this document must not stand in for policies the business has issued.

## 12. References

- [VNPAY — Payment gateway integration, IPN and return page](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html): reference for verifying and updating transactions.
- [VNPAY — Querying payment results and refund requests](https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr%26refund.html): reference for reconciliation and refund tracking.

These sources support the payment direction. The choice of partner and the integration specification must be confirmed during delivery; this document does not name a provider.
