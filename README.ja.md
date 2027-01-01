# TurboWarp Table

<img src="assets/block-icon.svg" alt="" width="48" height="48">

[English](README.md) | 日本語

Scratch のリストを表として扱い、行や列の検索、更新、集計を行います。

## 現在の動作

ホストから Scratch のリストと [Variable Table の純粋モデル](https://github.com/kubohiroya/turbowarp-plus-editor-variable-table/blob/0f219cbb3b9d59b94966637d3d400f5eee4a3b2f/src/model.ts) を受け取り、React を読み込まずに表を操作します。開発用 ID `kubohiroyatable` と opcode は暫定です。

単体版を非サンドボックスで実行すると、同梱したモデルを使って実行中の VM のリストを読み書きします。たとえばスプライト専用リストに `{"price":10}` と `{"price":20}` があれば、price 列の合計は 30 です。Named Values の宣言はリストを開くたびに原本から取得します。非サンドボックス実行の許可がなければ単体版は登録されません。許可後も VM がなければ操作は `UNAVAILABLE` になります。Named Values と Named Functions はそれぞれ宣言と行関数を使う場合に追加します。

下の例では「表 の price 列の合計」で 220 を取得し、「表 の 2 行目の price を 150 にする（数値）」を実行すると合計が 250 になります。列の一覧、セルの有無、値・型・JSON の取得、最初に一致した行の検索、型検査、直前のエラーと行番号の照会もできます。

- 行番号と行列の列番号は1始まりです。オブジェクトの列名は文字列で完全一致させます。欠損と JSON の null を区別します。合計では欠損・null を飛ばし、数値文字列はエラーとします。空の合計は0です。
- 取得値は写しです。更新時は宣言済みなら行全体を検証してから1項目だけを置換し、モニターを更新対象にします。宣言した格納方式は `storage` に `native` または `json-text` を指定します。省略時は各行の格納方式を保ちます。宣言を解決できない場合は `schema: null` で書き込みを防ぎます。
- API は `ok` で成否を判定できます。失敗時はコードと、特定できた場合は1始まりの行番号を返します。成功で同じスレッドの直前エラーを消去します。エラー照会では消しません。

## ビルドと検証

Node.js 26 と pnpm 12.31.0 を使用します。単体版、マニフェスト、型定義付きの ESM モジュールを生成します。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm check
```

公開前に `pnpm run release:archive` と `npm pack --ignore-scripts` で ZIP と npm アーカイブをローカルに作成できます。`pnpm check` は単体版の権限、ESM の明示的な登録、各配布物の一致を確認します。リリース用のワークフローは `v` とパッケージの版を組み合わせたタグ用です。

## ホストへの接続例

ローカルでビルド後、Variable Table 0.7.1 のモデルを渡します。[ホストとモデルの型](src/api.ts) を参照してください。インポート時の自動登録は行いません。

```ts
import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {createExtension, createTableHost, type Json, type ScratchApi} from '@kubohiroya/turbowarp-table';

export function register(scratch: ScratchApi) {
  const list: {value: Json[]} = {value: ['{"price":100}', {price: 120}]};
  const host = createTableHost(model, {
    resolve: ref => ref.ownerId === 'stage' && ref.listId === 'goods' ? {list} : undefined
  });
  const opened = host.openTable({ownerId: 'stage', listId: 'goods'});
  if (!opened.ok) throw Error(opened.code);
  const table = opened.value;
  console.log(table.sum('price')); // {ok: true, value: 220}
  table.setCell(2, 'price', 150);
  console.log(table.sum('price')); // {ok: true, value: 250}
  scratch.extensions.register(createExtension(scratch, table));
}
```

リストメニューを使う場合は `createExtension(scratch, undefined, lists)` に `BlockLists` を渡します。`choices()` で ID と表示名を提供し、`open(ref, callerTargetId)` で毎回権限を確認します。共有リストはステージ、専用リストは実行個体で解決し、クローンの宣言は原本から読みます。存続中は同じリスト実体を返し、削除や作品切替で解決を止めます。実行時に同名の別リストで代用することはありません。

`createScratchLists` のメニューには `{"listId":"goods","scope":"sprite"}` のようにリスト ID と範囲だけを保存します。`stage` は共有リスト、`sprite` は実行個体の専用リストです。再読込後に所有元の ID が変わっても、同じリストを解決します。`sprite` は常に実行個体の原本のリストなので、同じスプライトを2回取り込んで ID が重複しても、それぞれが自分のリストを使います。リストがなければ `NO_LIST` になります。単体版では、エディターでスプライトを複製すると、複製したブロックの選択を複製先の同じ名前のリストに付け替えます。0.0.3 以前で複製したスプライトは、ブロックのリストを選び直してください。旧 `ownerId` 形式はその ID の実体がある間だけ使えます。原本のリストが削除・置換されると、クローンにリストが残っていても以前の参照は失効し、待機中の行関数の結果を破棄します。

関数値と捕捉した値は行処理の開始時に複製します。ID 付きの関数値は改名後もその ID で解決し、旧形式は名前と所有スプライトで解決します。

`TableSource.call` で Named Functions の関数参照を呼び出し、開始時の行の写しを絞り込み・変換・集計・検索・安定ソートに使えます。5種類の関数ブロックからこれらを利用できます。比較のたびに宣言を読み直さずに済むよう、ホストは `TableSource.isCurrent(ref, list)` を提供できます。省略時は `resolve(ref)?.list === list` で確認します。関数の待機中にリストが削除・置換されると、元の行番号と `CANCELLED` を返します。並べ替えの中断時は、比較していた左側の元の行番号を返し、途中までの並びを返しません。「各行について」は開始時の行番号と値を固定し、入れ子ごとに「現在の行番号」「現在の行の列」を取得できます。

VM 結線には `const lists = createScratchLists(model, runtime, namedValuesExtension)` を用意し、`createExtension(scratch, undefined, lists)` を登録します。原本の `getListDeclaration` と `getListStorage` を参照し、関数は `function-calls/v1` の `callResult` を使い、実行個体として呼びます。Named Functions 0.30.0 以降が必要で、なければ `UNAVAILABLE` を返します。それ以外の失敗は、`NOT_FOUND`、`OUT_OF_SCOPE`、`EXECUTION_FAILED` など Named Functions のコードをそのまま返します。リセット時は待機中の呼び出しを中断し、関数のスクリプトは Named Functions が止めます。全停止・再読み込みで参照を失効し、破棄時に `lists.dispose()` を呼びます。ローカルの Plus Editor で SB3 の再読込後とオフライン HTML で合計を確認しました。切り戻し時は提供元の結線を外し、リストや宣言を変更せず固定版を戻します。

## 関連 Issue

[#442](https://github.com/kubohiroya/turbowarp-plus-packages/issues/442) · [#430](https://github.com/kubohiroya/turbowarp-plus-packages/issues/430) · [#454](https://github.com/kubohiroya/turbowarp-plus-packages/issues/454) · [#455](https://github.com/kubohiroya/turbowarp-plus-packages/issues/455) · [#447](https://github.com/kubohiroya/turbowarp-plus-packages/issues/447)

ビルド構成は [turbowarp-extension-template 0.13.5](https://github.com/kubohiroya/turbowarp-extension-template/tree/57bc0de6de4babb5211cc14da9110bed00e1c2a5) を基にしています。[MPL-2.0](LICENSE) で提供します。
