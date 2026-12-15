library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.lab_math.all;

entity tb_checks is end entity;

architecture verify of tb_checks is
begin
  process
    constant expected_lut : std_logic_vector(15 downto 0) := x"A786";
    variable lowest, n_lowest : natural;
    variable want : mask3;
    procedure check_mod(n : word64; expected : natural) is
    begin
      assert to_integer(mod21(n)) = expected report "remainder mismatch: " & to_hstring(n) severity failure;
    end procedure;
  begin
    for i in 0 to 15 loop
      assert rule4(std_logic_vector(to_unsigned(i, 4))) = expected_lut(i)
        report "cell truth table mismatch at input " & integer'image(i) severity failure;
    end loop;

    check_mod(x"0000000000000000", 0);
    check_mod(x"0000000000000001", 1);
    check_mod(x"0000000000000014", 20);
    check_mod(x"0000000000000015", 0);
    check_mod(x"000000007FFFFFFF", 1);
    check_mod(x"0000000080000000", 2);
    check_mod(x"0000000100000000", 4);
    check_mod(x"8000000000000000", 8);
    check_mod(x"FFFFFFFFFFFFFFFF", 15);
    check_mod(x"A5A5A5A5A5A5A5A5", 6);
    check_mod(x"0123456789ABCDEF", 6);

    for a in 0 to 15 loop
      for b in 0 to 15 loop
        for c in 0 to 15 loop
          lowest := minimum(a, minimum(b, c));
          n_lowest := boolean'pos(a = lowest) + boolean'pos(b = lowest) + boolean'pos(c = lowest);
          want := "000";
          if n_lowest = 1 then
            if a = lowest then want(2) := '1'; end if;
            if b = lowest then want(1) := '1'; end if;
            if c = lowest then want(0) := '1'; end if;
          end if;
          assert unique_low(to_unsigned(a, 4), to_unsigned(b, 4), to_unsigned(c, 4)) = want
            report "unique minimum mismatch" severity failure;
        end loop;
      end loop;
    end loop;
    report "Passed 16 local rules, 11 wide remainders and all 4096 comparator triples.";
    std.env.finish;
  end process;
end architecture;
