inventario = {"teclados": 8, "ratones": 12, "monitores": 4}

for componente, unidades in inventario.items():
    print(f"{componente.capitalize()}: {unidades}")

print(f"Total: {sum(inventario.values())} unidades")
