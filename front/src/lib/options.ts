// 選ぶもの（{ value, label } の並び）の値から名前を引く（無ければ ""）
export function labelOf<T>(options: readonly { value: T; label: string }[], value: T) {
  return options.find((option) => option.value === value)?.label ?? "";
}
