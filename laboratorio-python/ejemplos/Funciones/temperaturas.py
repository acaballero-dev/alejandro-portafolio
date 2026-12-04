def a_fahrenheit(celsius):
    return celsius * 9 / 5 + 32


for celsius in (0, 12, 21, 37):
    print(f"{celsius:>2} °C = {a_fahrenheit(celsius):5.1f} °F")
