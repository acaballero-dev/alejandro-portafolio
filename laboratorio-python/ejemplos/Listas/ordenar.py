equipos = ["portatil-03", "servidor-01", "portatil-01"]

for puesto, equipo in enumerate(sorted(equipos), start=1):
    print(f"{puesto}. {equipo}")
