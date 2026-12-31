# turbowarp-table 作業規約

- 仕様と進捗の正本は [担当 Issue #430](https://github.com/kubohiroya/turbowarp-plus-packages/issues/430) と [Epic #442](https://github.com/kubohiroya/turbowarp-plus-packages/issues/442)。関連する依存と完了条件を着手前に確認する。
- Scratch のリストを表として扱い、行や列の検索、更新、集計を行います。 機能本体、API、日英のブロック文言、テストはこのリポジトリで管理する。Plus Editor は版固定と結線を担当する。
- `src/api.ts` は契約案。外部パッケージの内部実装を複製せず、公開 API で接続する。VM 間で実行状態を共有しない。
- `src/bundle-module.ts` は読み込み時に登録しない。単体版の登録は `src/index.ts` に限定する。実装前の機能を利用可能と表示しない。
- 拡張 ID と opcode の確定は [Epic の決定表](https://github.com/kubohiroya/turbowarp-plus-packages/issues/442)に記録する。保存済みの ID を無断で変更しない。外部リソースが必要になれば利用宣言と許可処理を先に整備する。
- コードコメントは英語。両 README を同期する。変更箇所のテストを行い、配布物は `pnpm build` で再生成する。生成物は直接編集しない。
- 外部への変更は対象と操作について明示承認を得る。公開前に `pnpm check` を実行する。切り戻しでは利用側の結線を外し、固定版を戻して元の作品を保持する。
